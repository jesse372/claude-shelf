# Ad Library sweep

Find out what ads are working in any industry. Meta's public Ad Library shows every live ad and the day it started,
but never the results. An ad a business has kept paying for 60+ days is probably making money, so this pulls only those.

1. `./launch.sh adlib 9377` starts a headless Chrome (needs Google Chrome on a Mac; no login, read-only).
2. Edit `JOBS` in `sweep.mjs`: pairs of country code + search words, e.g. `["AU","wedding photographer perth"]`.
3. `node sweep.mjs` saves one JSON file per search into `data/` (create the folder first).
4. `python3 parse.py` merges them into `all.json`: advertiser, start date, days running, copies, wording, video or photo, link.

Then ask Claude to read `all.json`, drop advertisers that are not in your trade, and list the long-running ads
with several copies. Some searches return nothing on a first try; run them again.
