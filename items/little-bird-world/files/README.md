# Pip's Little World

## Current set-up (rebuilt 2026-12-21: "not anywhere near as good as that other bird, make it as good")
Pip used to freeze between thoughts: his mind was a Mac daemon on ChatGPT (75 s a thought, plan limits, hung on the LaCie drive), about 12 thoughts a day. Now his life and mind run in the cloud and the Mac only checks on him.

| Piece | Where |
|---|---|
| App | https://pip.jessechance.com : Worker `pip-app` (`app/src/index.js` + `page.html`, `public/scene.js`). Owner login only. Tabs: Pip, Talk, Requests, Diary (Diary + letters / Made / Today), Mind. Deploy: `cd app && npx wrangler deploy` |
| Requests | Pip files one with `ask` in a chat reply or a thought (goes up at once, max 3 open, lapses after 3 days). It can name a shop `item` or `shells`; Jesse gets a one-tap Give button (`/answer` with `give:true`). If he named nothing, Jesse can pick a present from a list on the card. Thinking pace: `pace()` spreads what is left of the day's allowance over his waking hours, so a chatty morning does not leave him thoughtless till evening. Open ones also show at the end of Talk |
| Presents | `/takeback {at,kind}` takes back a present Jesse gave (the thing, or whatever shells are left). UI: Give shells or presents > What you gave him, or tap an answered request. A yes to a want always asks what to give |
| Presents made to order | `shared/gifts.js`. Jesse taps Accept on something the shops do not sell -> `/answer {make:true}` -> ask is `making` -> `makeGift()` designs it with the free model, `cleanGift()` checks it, `giveMade()` puts it in the world (boat he sails, ride, building, machine, thing by the nest, hat, food) and hands it over. Needs-words requests go back open with a note. 5 failures = back open. `settleMade()` clears it away when it leaves his bag |
| Personality | His own (Jesse 2026-12-23). `become()` lets him rewrite traits, core, `sheet.with_jesse` and `sheet.voice` at bedtime or, max 5 a day, in a chat (`me`). Old selves in `souls`. Do NOT script his moods or manners in the prompts |
| World + mind | Worker `pip-world-engine` (`backend/worker.js`, one Durable Object). An **alarm** moves him along every few seconds. Deploy: `cd backend && npx wrangler deploy` |
| Rules | `shared/world.js` (needs, actions), `shared/town.js` (places), `shared/mind.js` (feed, memory, wants, beliefs, lessons: no model), `shared/life.js` (what he does next, keepers' characters, ALL prompts) |
| Health | `runtime/health.py` (LaunchAgent `com.jesse.pip-world`, every 30 min; `run.sh --usage` = allowance used) |
| Tests | `npm test`; `scripts/simulate-day.mjs` fast-forwards a saved world through a day with the real model so you can READ him before deploying |
| Local run | `cd backend && npx wrangler dev --port 8791 --var WORLD_TOKEN:test --compatibility-date 2026-07-01`; headless Chrome needs `--use-angle=metal --ignore-gpu-blocklist` |

**How he works (same shape as Pino).** A thought picks 2-4 moves and says why; the island carries them out or refuses; when the plan is empty he gets on with his day by himself with no model (`choose()`), so he never stands still. Three memories (long 48, recent 48, faded 200): nothing is kept unless it beats the weakest one, and being reminded makes a memory stronger. Wants/questions/worries cool off if ignored. "What life has taught him" is measured from what happened, never written by a model. Keepers have characters, remember him and pass on gossip. Each morning one call writes the day's island news. Bedtime (22:00): diary, small changes to who he is (old versions kept in `souls`), Sunday letter to Jesse. He makes songs, drawings, poems and builds, and goes back to them. Library = real Wikipedia (`safeQuery` keeps Jesse, names he mentions and work out of searches).

**Cost: free, capped in code.** Workers AI gives the account 10,000 neurons a day free (resets 08:00 Perth), more is BILLED. `HARD=8500` in `worker.js` stops every call; `SOFT=7000` spread over the day for his own thoughts, the rest kept for Jesse and bedtime. **Never raise HARD without Jesse's yes.** Other Workers AI use on this account shares the 10,000: lower HARD if something else starts using it. Main model DeepSeek V4.1 Flash, spare Gemma 4. If a model is retired, change `MODEL`/`SPARE`.

The old Mac/ChatGPT/local-Qwen runner is in `runtime/retired/`. World backup from before the change: `loops/pip-world/state/world-before-2026-12-21.json`.

## 2026-12-29: "make him way better" (live)
Found by reading his real day, not by tests: 80 of 150 logged actions were word-for-word repeats, he had no thought of his own 06:00-08:00 every morning (health check called it "stuck" five times a day), searches missed, and he owned 118 paper twists.
- **Fresh words** (`linesWanted`/`freshPrompt`/`setFresh` in `shared/life.js`, `pickLine` in `shared/town.js`, kind `lines` in the worker): twice a day one call (about 80 units) writes 2 new lines for the 9 most worn activities, kept in `s.lines` (5 a key), taken in turn with the original. They only change how a thing is told. A self-chosen line already in the feed in the last 3 h is not logged again.
- **Mornings**: `MORN=900` units of `SOFT` are kept for 06:00-08:00 (the end of the allowance's day). `HARD`/`SOFT` unchanged. `/check` no longer fails when he is awake with the day's thinking spent.
- Left to himself he takes longer over things (60-150 s) and does not buy a thing he already has. A move aimed at the wrong door (`the-signal-mirror.read-arms`) goes to the place that has it (`nearDo`). `change` works on land he shaped. He is told when making is full for the day and when a half-built place can next be worked on.
- **Search** (`keywords` in `shared/web.js`): looks up the subject, not the whole question ("how do time balls work" -> "time balls"), and widens when little comes back.
- **App Talk tab**: was redrawn every poll and pulled the page back to the end, so a small scroll up to read was undone every few seconds. Now redrawn only on change; a long answer is shown from its first line.
- Roll back: backend `f2e1c813-47a5-43a7-98aa-ad626f9de10b`, app `404877d0-5068-4929-b34d-ffe87c295fb2` (`s.lines` is ignored by the old code).
- **Other birds** (`shared/mates.js`, Jesse said yes the same day): Pike the sooty oystercatcher arrived 17:32. A mate is a creature, not a present: character written once by the model from what Pip asked for (`friendPrompt`), own day flying between the places he likes (`mateStep`, no model), Pip talks to him anywhere (`{"talk":"Pike"}`, about 15 units) or asks him along (`{"invite":"Pike"}`), and up to 5 times a day he speaks first (`s.mateWant` -> kind `mate`). He keeps notes on Pip (`m.notes`) and warmth in `s.folk[mate id]`. Drawn by `mateBird`/`matesStep` in `app/public/scene.js`. Max 3. Agent-only endpoint, not reachable from the app: `POST /friend {"text":"what sort of friend"}` sends one, `{"leave":"name"}` has one go. Do not script what the two make of each other.
- Roll back to before the mates: backend `2b5a365b-fe2f-4bc5-a476-03afe834981e`, app `34f92aef-b066-4501-81ce-09edf879f17a` (the older code ignores `s.mates`, but `FOLK` would lose Pike: remove him with `/friend {"leave":"Pike"}` first).

## His own world, money, the internet and the city (2026-12-23, live)
Jesse: "give it free reign to build its own world and learn and grow", "let it access the internet", "don't max out what I can gift him", "a fully functioning economy", "a boat to the mainland".

| New file | What |
|---|---|
| `shared/growth.js` | Places he founds (3 building stages, a keeper, prices, visitors), machines (parts + small rules such as "when it rains, ring"; data only, never code), new land (`capes`), skills that rise with practice, what he knows, and the **big idea** he picks each morning with steps he works through |
| `shared/economy.js` | Two towns, 10 goods, shops, wages, rent, bank and loans, ferry merchants, shortages. A closed system: shells only move, and the only new ones are Jesse's gifts (`eco.minted`). Hourly, no model |
| `shared/city.js` | Port Meridian: 23 places with keepers. He sails by himself when a plan needs it and picks where he lives (`homeAt`); city rent is taken at 06:00, three missed days and he loses the room |
| `shared/web.js` | **Read-only** internet: search (Wikipedia, Hacker News) and pages. He can only open a link he has been shown, a site on `SITES`, or one Jesse sent. Never forms, logins or addresses he makes up. robots.txt respected. `safeQuery` keeps Jesse out of search words. Real Perth weather hourly (Open-Meteo) |

- Gifts have no limit: any number of shells, any shop item (`/gift` with `{kind:'shells',n}` or `{item,n}`).
- World version 6. The world before it is kept for good in the `past` table (`/export-before`) and in `loops/pip-world/state/world-before-v6-2026-12-23.json`. `/export` = whole live world (token needed, not reachable from the app).
- App controls: thumb stick (or two-finger drag, or arrow keys) roams freely, one finger looks around, **Find Pip** snaps back. Machines really sound (`bell()` in `page.html`, `m.note` from `fire()`), after 'Turn sound on'; he can set one off with `{"ring":"name"}` and `machineLines()` tells him when each last went off.
- `shared/wares.js` = things with a price tag, lolly (1) to mansion (40,000): `{"buy":"id"}` / `{"sell_thing":"id"}` (60% back). Prices move with the town or their material. Vehicles speed him up and are drawn, speedboat/yacht replace his boat, cottage/mansion are built on the island by `settleHouses()` (bought or gifted), dear things have a daily upkeep. Big sums go mostly to the bank vault so one yacht does not cause inflation. The app's Money sheet has the 24-hour in/out and the full price list (`priceList`, `dayFlow`).
- Buying from his own place pays a supplier, not his own till (otherwise he can print money: there is a test).
- `simulate-day.mjs` takes `CAP=900` (stop calling the model after that many units) and `OUT=file`. Its units come from the same daily 10,000 but are NOT in the engine's own counter.
- Roll back: `npx wrangler rollback 077dc201-1628-4c29-a7d9-59c54f50f9de` (backend) and `48a798dc-de51-4456-b8f4-e347c130737d` (app), then restore the version 5 world: the old code does not know version 6.

**Look (2026-12-14, Jesse: 'more like Pino's world, that map looks crap and small')**: home screen is the 3D world full screen at street level behind Pip (drag to look, pinch to zoom), with a floating needs bar, clock chip, round mini-map (tap = list of places to fly to, or the whole island), speech bubble and a 'Right now' drawer. Scene: ring road + lanes, ~190 trees, bushes, rocks, flowers, street lamps and windows that light up at night, fountain square, clouds, sky colour by Perth time, wooden name boards. Buildings drawn PLACE_SCALE=2x. Test a daytime look with `?hour=11`.

**The town (2026-12-14, `shared/town.js`)**: island radius 50 (layout spread x2) with 17 places around his home (bakery, cafe, toy shop, bookshop, hat shop, market stall, post office, seed shed, hot pool, beach, jetty, lighthouse, fairground, bandstand, Windy Hill, observatory, library), each with a keeper and a menu. Money = shells (jobs, busking, selling fish/treasure; Jesse can give 5). Actions `do` (walks there, happens on arrival), `use`, `give`, `go place`. Shops shut at night (Perth time). Hats he buys show on the bird. Keepers have had characters and memories since 2026-12-21 (`FOLK` in `shared/life.js`).

Still open: phone notifications (Jesse dislikes extra alerts: ask first).

The sections below describe the first browser-only prototype (`dist/`).

An original 3D bird and island, inspired by the idea behind [Pino](https://pinos.world/facts). Pip chooses activities according to changing needs, visits places, responds to visitor gifts, and remembers what happened.

**This is a browser simulation prototype, not an LLM agent.** Dialogue is prewritten and decisions use a utility-based policy. It runs only while the tab is visible. There is no backend, scheduled service, account integration, or API charge. Each browser has its own life saved in localStorage. It does not simulate time away. Opening another tab pauses the older world to prevent competing saves.

## Run

Requires Node 20+ for the local preview; no npm install required.

```sh
npm start
```

Open http://127.0.0.1:4173. Or serve `dist/` with any static host. Three.js is vendored with its licence, so the site has no runtime CDN or font dependency.

Leave seeds, a pebble, or a greeting. Pip will respond when his needs and current activity allow it. Toggle rain, pause, or switch between 1×, 3× and 6× time. Drag to orbit, scroll or press +/− to zoom, R to reset the camera. Rename him in About. His journal can export the full save as JSON. Saves stay on that browser; clearing browser data removes them. Export is a backup file, with no in-app import yet.

## Structure

- `dist/brain.js`: validated state, needs, action selection, movement, outcomes and bounded memory (latest 80 events). Familiar places gain a small preference, while urgent needs override it.
- `dist/scene.js`: original procedural island, bird, lighting, weather and animation.
- `dist/app.js`: UI, local save/recovery, tab conflict handling and export.
- `test/brain.test.mjs`: long-run simulation, persistence, corruption, gifts and pause tests.

Run `npm test` for simulation checks. Browser checks cover desktop/mobile layout and controls.

## Next stage: a model-driven life

Keep this deterministic world as the authority. Move state into a single backend with durable storage. At meaningful events, send only the character, current needs, recent relevant memories, visible world and allowed action names to a language model. Validate its returned action before execution. Record the actual outcome before the next decision. Label failures and continue the current action without inventing a model response. Keep model keys server-side and cap daily requests and output tokens.

For an always-running version, add a bounded tick worker with heartbeat monitoring, restart recovery and a spending ceiling. The current static app does **not** include these features. A suitable teaching reference is the creator's MIT-licensed [pino-agent-loop](https://github.com/frommybrain/pino-agent-loop); this prototype contains no Pino code, assets or character text. The real Pino production engine is not public.

Original project code is MIT licensed. Third-party Three.js licence is in `dist/vendor/THREE-LICENSE.txt`.
