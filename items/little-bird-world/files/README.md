# Pip's Little World

## Current set-up (2026-12-14): Jesse's private pet, "as good as Pino but just for me"
| Piece | Where |
|---|---|
| App | https://pip.jessechance.com : Worker `pip-app` (`app/src/index.js` + `app/src/page.html`, appkit look, island-dusk palette). Jesse's normal login (shared AUTH KV), owner only. Tabs: Pip (3D island, needs, gifts), Talk, Requests (his asks + promises), Diary, Mind (character, beliefs, wonderings, brain + ChatGPT usage, pause/undo/rename). Deploy: `cd app && npx wrangler deploy` |
| World engine | Worker `pip-world-engine` (`backend/worker.js`, one Durable Object) + rules in `shared/world.js` (actions, needs, prompt). Deploy: `cd backend && npx wrangler deploy`. `app` reaches it by service binding + secret `WORLD_TOKEN` (Keychain `pip-world`/`agent`) |
| Mind runner | `runtime/agent.py --daemon` (LaunchAgent `com.jesse.pip-world`, loop folder `~/JesseOS/workspace/loops/pip-world`). Brain = Jesse's ChatGPT plan via `codex exec`; free local model when the plan is at its limit. Usage: `run.sh --usage` and the app's Mind tab |
| Pace | Jesse speaks or gives something: within seconds. App open: every 30 s. Alone: every 5 min. Asleep 22:00-06:00 Perth: one bedtime turn (diary + character), then a dream an hour |
| Testing | `backend`: `npx wrangler dev --port 8791 --var WORLD_TOKEN:test --compatibility-date 2026-07-01` (local world, never the live one), serve `app/src/page.html` + `app/public` against it, drive with browser-probe. Headless Chrome needs `--use-angle=metal --ignore-gpu-blocklist` to draw the island |
| Old site | pips-little-world.axialbeam4.chatgpt.site (first prototype, still reads the same world). `dist/` is its source |

**Look (2026-12-14, Jesse: 'more like Pino's world, that map looks crap and small')**: home screen is the 3D world full screen at street level behind Pip (drag to look, pinch to zoom), with a floating needs bar, clock chip, round mini-map (tap = list of places to fly to, or the whole island), speech bubble and a 'Right now' drawer. Scene: ring road + lanes, ~190 trees, bushes, rocks, flowers, street lamps and windows that light up at night, fountain square, clouds, sky colour by Perth time, wooden name boards. Buildings drawn PLACE_SCALE=2x. Test a daytime look with `?hour=11`.

**The town (2026-12-14, `shared/town.js`)**: island radius 50 (layout spread x2) with 17 places around his home (bakery, cafe, toy shop, bookshop, hat shop, market stall, post office, seed shed, hot pool, beach, jetty, lighthouse, fairground, bandstand, Windy Hill, observatory, library), each with a keeper and a menu. Money = shells (jobs, busking, selling fish/treasure; Jesse can give 5). Actions `do` (walks there, happens on arrival), `use`, `give`, `go place`. Shops shut at night (Perth time). Hats he buys show on the bird. Keepers are scenery for now: they have no minds of their own.

Still to build toward Pino: other characters, places to visit, looking things up, a weekly letter, phone notifications when he asks or tells you something.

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
