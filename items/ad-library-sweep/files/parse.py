import json,glob,re,datetime,collections,sys
MON={m:i+1 for i,m in enumerate("Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split())}
today=datetime.date.today()
ads={}
for f in glob.glob("data/*.json"):
    d=json.load(open(f))
    for a in d["ads"]:
        t=a["text"]
        m=re.search(r"Started running on (\d+) (\w{3}) (\d{4})",t)
        if not m: continue
        start=datetime.date(int(m[3]),MON[m[2]],int(m[1]))
        lines=[l.strip() for l in t.split("\n") if l.strip() and l.strip()!="\u200b"]
        try: i=lines.index("Sponsored"); page=lines[i-1]; body=lines[i+1:]
        except ValueError: page="?"; body=lines
        n=re.search(r"(\d+) ads use this creative",t)
        x=ads.setdefault(a["id"],dict(id=a["id"],page=page,start=str(start),days=(today-start).days,body=body,video=a["video"],nimg=a["nimg"],copies=int(n[1]) if n else 1,poster=a.get("poster"),img=a.get("img"),links=a.get("links"),found=[]))
        x["found"].append(d["country"]+":"+d["q"])
json.dump(list(ads.values()),open("all.json","w"),indent=1)
print(len(ads),"unique ads")
