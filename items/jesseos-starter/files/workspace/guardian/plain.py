#!/usr/bin/env python3
"""plain.py <registry.json>: rewrite a guardian alert body (stdin) in plain words for the phone.
'- com.jesse.x — last run exited 1 (tier1 tried: ...)'  ->  '- x (what it does): its last run failed'
Any line it does not recognise is passed through unchanged."""
import json, re, sys

R = {j["label"]: j for j in json.load(open(sys.argv[1]))["jobs"]}


def what(label):
    w = R.get(label, {}).get("what", "")
    w = re.sub(r"^.{0,70}?:\s+", "", w, count=1) if re.match(r".{0,70}?:\s", w) else w   # drop the schedule prefix
    w = re.split(r"\s*\(|[.;]\s|\s[—-]\s", w)[0].strip()
    return w[:80]


def why(r):
    r = re.sub(r"\s*\(tier1 tried:.*$", "", r).strip(" —-")
    out = []
    for part in r.split("; "):
        if "self-repair did not verify" in part: out.append("Claude tried to fix it and could not")
        elif part.startswith("last run exited"): out.append("its last run failed")
        elif part.startswith("health probe failed:"):
            d = part.split(":", 1)[1].strip()
            out.append("its check failed" + ("" if re.match(r"(grep|tail|test|\[|L=|t=|/bin/)", d) or not d else ": " + d[:140]))
        elif part.startswith("hasn't run for"): out.append(part.split(" (")[0])
        elif "new error line" in part: out.append("errors in its log" + (": " + part.split("e.g. ", 1)[1][:110] if "e.g. " in part else ""))
        elif part.startswith("not loaded"): out.append("it is switched off")
        elif part.startswith("daemon not running"): out.append("it stopped running")
        elif part.startswith("corrupt state"): out.append("a saved file is damaged")
        elif part: out.append(part[:140])
    return ", ".join(dict.fromkeys(out)) or "not working"


def short(label):
    return re.sub(r"^com\.(jesseos|jesse)\.", "", label)


for line in sys.stdin.read().splitlines():
    m = re.match(r"^- ([A-Za-z0-9._-]+) ?(.*)$", line)
    if m and m.group(1) in R:
        w = what(m.group(1))
        print(f"- {short(m.group(1))}" + (f" ({w})" if w else "") + ": " + why(m.group(2)))
    elif line.startswith("Auto-repaired this run:"):
        names = sorted({short(l) for l in re.findall(r"(com\.[A-Za-z0-9._-]+?):? ", line) if l.rstrip(":") in R or l in R})
        print("Fixed themselves this time: " + (", ".join(names) or "some jobs"))
    elif line.startswith("Stages still RED"):
        print("Not working, and could not fix themselves:")
    elif line.startswith("Already reported, still not fixed"):
        head, _, rest = line.partition(":")
        print("Already told you, still broken (nothing new):" + "".join(" " + short(x) for x in rest.split()) if rest else line)
    else:
        print(line)
