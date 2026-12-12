# Pip's Little World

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
