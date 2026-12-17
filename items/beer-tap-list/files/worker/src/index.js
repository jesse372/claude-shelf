/**
 * ontap-publish — lets the tap-list editor save without holding a GitHub token.
 *
 * Why this exists: the token used to live in the browser's local storage, so
 * clearing browsing history wiped it and publishing broke. Now the token is a
 * server-side secret here, and the only thing the browser holds is a password
 * he can simply retype.
 *
 * Routes (all POST, JSON):
 *   /check    { password }                    -> { ok }
 *   /publish  { password, message, files[] }  -> { ok }   files: [{ path, content }]
 *   /laugh    {} | {n} | {text,secs} | {img,secs} | {fx,secs}  -> the TVs run a gag
 *   /auto     { on, from, to }                -> hourly gag schedule (GET reads it)
 *   /live     (GET, WebSocket)                -> the TVs listen here; a publish arrives at once
 *
 * A cron trigger (wrangler.toml, top of every hour) fires the next gag in the
 * rotation by itself when /auto says it may, so the board has a laugh on the hour
 * without anyone pressing anything.
 *
 * Everything else — the board, taps.json, GitHub Pages, the Fire TV app — is
 * untouched. This only replaces the editor's save path.
 */

const JSON_HEADERS = { "Content-Type": "application/json" };

const LB_TO_KG = 0.45359237;

/**
 * Work a percentage out of whatever a device is able to measure.
 *
 * Deliberately forgiving about names, because every ecosystem spells these
 * differently and the alternative is a support conversation per brand. Returns
 * null when there is not enough to go on — a wrong level is worse than none.
 */
function toPercent(r) {
  const num = (...keys) => {
    for (const k of keys) {
      if (r[k] !== undefined && r[k] !== null && String(r[k]).trim() !== "") {
        const n = Number(r[k]);
        if (Number.isFinite(n)) return n;
      }
    }
    return null;
  };

  const pct = num("percent", "pct", "level", "remaining_percent");
  if (pct !== null) return pct;

  // Volume left, against the keg's size.
  const litres = num("litres", "liters", "l", "remaining_l");
  const capL = num("capacity_l", "capacity", "keg_l", "size_l");
  if (litres !== null && capL) return (litres / capL) * 100;

  const ml = num("ml", "millilitres", "milliliters", "remaining_ml");
  const capMl = num("capacity_ml", "keg_ml", "size_ml");
  if (ml !== null && capMl) return (ml / capMl) * 100;

  // Weight, against the empty and full weights of that keg. This is what a load
  // cell under a keg actually knows.
  let kg = num("kg", "weight_kg", "weight");
  let empty = num("empty_kg", "tare_kg", "tare");
  let full = num("full_kg", "gross_kg");
  const lb = num("lb", "lbs", "pounds", "weight_lb");
  if (kg === null && lb !== null) {
    kg = lb * LB_TO_KG;
    const eLb = num("empty_lb", "tare_lb"), fLb = num("full_lb");
    if (empty === null && eLb !== null) empty = eLb * LB_TO_KG;
    if (full === null && fLb !== null) full = fLb * LB_TO_KG;
  }
  if (kg !== null && empty !== null && full !== null && full > empty) {
    return ((kg - empty) / (full - empty)) * 100;
  }

  return null;
}

/** Store readings against tap numbers. Shared by the GET and POST forms. */
async function storeLevels(env, cors, readings, token) {
  // Fails closed: with no DEVICE_TOKEN set, nothing can write levels at all.
  if (!env.DEVICE_TOKEN) {
    return json({ ok: false, error: "Levels are not enabled — set the DEVICE_TOKEN secret" }, 503, cors);
  }
  if (!safeEqual(token, env.DEVICE_TOKEN)) {
    await sleep(1000);
    return json({ ok: false, error: "Bad token" }, 401, cors);
  }
  if (!Array.isArray(readings) || !readings.length) {
    return json({ ok: false, error: "No readings" }, 400, cors);
  }

  const raw = (await env.SIGNAL.get("levels")) || "{}";
  let taps = {};
  try { taps = JSON.parse(raw); } catch (e) {}

  const now = Date.now();
  const stored = [];
  for (const r of readings) {
    if (!r || typeof r !== "object") continue;
    const tapRaw = r.tap ?? r.num ?? r.tap_number ?? r.id;
    const tap = Number(tapRaw);
    if (!Number.isInteger(tap) || tap < 1 || tap > 99) continue;

    let pct = toPercent(r);
    if (pct === null) continue;
    // A keg cannot be more than full or less than empty, whatever the scale drifts to.
    pct = Math.max(0, Math.min(100, Math.round(pct * 10) / 10));

    taps[String(tap)] = {
      pct,
      at: now,
      src: String(r.src || r.source || r.device || "sensor").slice(0, 32),
    };
    stored.push({ tap, pct });
  }

  if (!stored.length) {
    return json({ ok: false, error: "Nothing usable — see SENSORS.md for the fields" }, 400, cors);
  }
  await env.SIGNAL.put("levels", JSON.stringify(taps));
  return json({ ok: true, stored }, 200, cors);
}

function corsHeaders(env, request) {
  const allowed = env.ALLOWED_ORIGIN || "*";
  const origin = request.headers.get("Origin") || "";
  return {
    // Echo the origin only when it matches, so this can't be driven from elsewhere.
    "Access-Control-Allow-Origin": origin === allowed ? origin : allowed,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

function json(body, status, extra) {
  return new Response(JSON.stringify(body), {
    status: status || 200,
    headers: { ...JSON_HEADERS, ...(extra || {}) },
  });
}

/** Length-independent comparison, so timing can't leak the password. */
function safeEqual(a, b) {
  const x = new TextEncoder().encode(String(a || ""));
  const y = new TextEncoder().encode(String(b || ""));
  if (x.length !== y.length) return false;
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function gh(env, path, init) {
  const res = await fetch("https://api.github.com" + path, {
    ...init,
    headers: {
      Authorization: "Bearer " + env.GH_TOKEN,
      Accept: "application/vnd.github+json",
      "User-Agent": "ontap-publish",
      "Content-Type": "application/json",
      ...(init && init.headers ? init.headers : {}),
    },
  });
  return res;
}

/** Write one file, looking up its sha first (GitHub needs it to replace). */
async function putFile(env, path, content, message) {
  const base =
    "/repos/" + env.GH_OWNER + "/" + env.GH_REPO + "/contents/" + path;

  const head = await gh(env, base + "?ref=" + encodeURIComponent(env.GH_BRANCH), {
    method: "GET",
  });
  if (head.status !== 200 && head.status !== 404) {
    return { ok: false, status: head.status, error: "Could not read " + path };
  }
  let sha = null;
  if (head.status === 200) {
    const j = await head.json();
    sha = j && j.sha;
  }

  // Base64 of UTF-8, chunked so large backgrounds don't blow the call stack.
  const bytes = new TextEncoder().encode(content);
  let bin = "";
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + CHUNK));
  }

  const body = {
    message: message || "Update tap list",
    content: btoa(bin),
    branch: env.GH_BRANCH,
  };
  if (sha) body.sha = sha;

  const put = await gh(env, base, { method: "PUT", body: JSON.stringify(body) });
  if (put.status === 200 || put.status === 201) return { ok: true };

  let msg = "GitHub said " + put.status;
  try {
    const j = await put.json();
    if (j && j.message) msg += ": " + j.message;
  } catch (e) {}
  return { ok: false, status: put.status, error: msg };
}

// The laugh signal is JSON {t, n, text?, secs?}; older writes were "t:n".
function readLaugh(raw) {
  if (raw.charAt(0) === "{") {
    try {
      const j = JSON.parse(raw);
      const out = { t: Number(j.t) || 0, n: Number(j.n) || 0 };
      if (typeof j.text === "string" && j.text) out.text = j.text;
      if (j.img) out.img = 1;
      if (typeof j.fx === "string" && j.fx) out.fx = j.fx;
      if (out.text || out.img || out.fx) out.secs = Number(j.secs) || 30;
      return out;
    } catch (e) {}
  }
  const [t, n] = raw.split(":");
  return { t: Number(t) || 0, n: Number(n || 0) || 0 };
}

// Hourly schedule, kept in KV under "auto": { on, from, to, last, lastN, count }.
// `from`/`to` are Perth hours (0-23); both null = any time of day. The window is
// [from, to) and may wrap midnight (e.g. 16 -> 1 = four in the afternoon to 1 am).
const AUTO_DEFAULT = { on: true, from: null, to: null, last: 0, lastN: null, count: 0 };
const AUTO_TZ = "Australia/Perth";

async function readAuto(env) {
  let j = {};
  try { j = JSON.parse((await env.SIGNAL.get("auto")) || "{}") || {}; } catch (e) {}
  const hour = (v) => (Number.isInteger(v) && v >= 0 && v <= 23 ? v : null);
  return {
    on: j.on === undefined ? AUTO_DEFAULT.on : !!j.on,
    from: hour(j.from),
    to: hour(j.to),
    last: Number(j.last) || 0,
    lastN: Number.isInteger(j.lastN) ? j.lastN : null,
    count: Number(j.count) || 0,
  };
}

function localHour(d, tz) {
  const h = new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "numeric", hourCycle: "h23" })
    .formatToParts(d).find((x) => x.type === "hour");
  return h ? Number(h.value) % 24 : d.getUTCHours();
}

function inWindow(hour, from, to) {
  if (from === null || to === null || from === to) return true;
  return from < to ? (hour >= from && hour < to) : (hour >= from || hour < to);
}

// Write the signal every TV is polling for. Shared by POST /laugh and the cron.
async function fireLaugh(env, body) {
  body = body || {};
  let n;
  if (Number.isInteger(body.n) && body.n >= 0 && body.n < 1000) {
    n = body.n;                       // fire a specific gag
  } else {
    const prev = readLaugh((await env.SIGNAL.get("laugh")) || "0:0");
    n = (prev.n + 1) % 1000;          // the next one in the rotation
  }
  const sig = { t: Date.now(), n };
  // Optional: a word for the TV to handwrite across the screen.
  if (typeof body.text === "string" && body.text.trim()) sig.text = body.text.trim().slice(0, 40);
  if (body.img === true) sig.img = 1;      // show the staged picture
  // A screen effect by name, e.g. {"fx":"jumble","secs":2}. Short ones allowed.
  if (typeof body.fx === "string" && /^[a-z]{1,20}$/.test(body.fx)) sig.fx = body.fx;
  // A fake phone notification on the telly: {"fx":"notify","from":"Mum","msg":"..."} (blank = a random one)
  if (sig.fx === "notify" && (typeof body.from === "string" || typeof body.msg === "string"))
    sig.note = { from: String(body.from || "").trim().slice(0, 30), msg: String(body.msg || "").trim().slice(0, 140) };
  if (sig.text || sig.img) {
    const secs = Number(body.secs);
    sig.secs = Number.isFinite(secs) ? Math.max(5, Math.min(120, Math.round(secs))) : 30;
  } else if (sig.fx) {
    const secs = Number(body.secs);
    sig.secs = Number.isFinite(secs) ? Math.max(1, Math.min(30, secs)) : (sig.fx === "notify" ? 8 : 2);
  }
  await env.SIGNAL.put("laugh", JSON.stringify(sig));
  try { await caches.default.delete(new Request("https://ontap-cache.local/laugh")); } catch (e) {}
  return sig;
}

// The hourly gag. Returns what it did, for the log and for /auto's `last`.
async function autoLaugh(env, now) {
  const auto = await readAuto(env);
  const hour = localHour(now, AUTO_TZ);
  if (!auto.on) return { fired: false, why: "off", hour };
  if (!inWindow(hour, auto.from, auto.to)) return { fired: false, why: "outside hours", hour };
  // Belt and braces: never double up if the trigger is ever retried inside the hour.
  if (now.getTime() - auto.last < 50 * 60 * 1000) return { fired: false, why: "already fired this hour", hour };
  const sig = await fireLaugh(env, {});
  auto.last = sig.t; auto.lastN = sig.n; auto.count += 1;
  await env.SIGNAL.put("auto", JSON.stringify(auto));
  return { fired: true, hour, n: sig.n };
}

// ---- phone alerts (Web Push, VAPID, empty body: the app's service worker fetches /push/latest) ----
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
let vapidKey = null;
async function vapidJWT(env, aud) {
  if (!vapidKey) vapidKey = await crypto.subtle.importKey("jwk", JSON.parse(env.VAPID_PRIVATE_JWK), { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const enc = new TextEncoder(), e = (o) => b64u(enc.encode(JSON.stringify(o)));
  const unsigned = e({ typ: "JWT", alg: "ES256" }) + "." + e({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: "mailto:alerts@madlad-taps.workers.dev" });
  return unsigned + "." + b64u(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, vapidKey, enc.encode(unsigned)));
}
const okEndpoint = (e) => typeof e === "string" && e.length < 1000 &&
  /^https:\/\/[a-z0-9.-]+\.(googleapis\.com|push\.apple\.com|mozilla\.com|windows\.com|notify\.windows\.com)\//i.test(e);
async function readSubs(env) { try { return JSON.parse((await env.SIGNAL.get("pushsubs")) || "[]"); } catch (e) { return []; } }
async function pushAll(env, title, body) {
  await env.SIGNAL.put("pushmsg", JSON.stringify({ title, body, t: Date.now() }));
  const subs = await readSubs(env); let sent = 0; const keep = [];
  await Promise.all(subs.map(async (ep) => {
    try {
      const u = new URL(ep);
      const r = await fetch(ep, { method: "POST", headers: { Authorization: `vapid t=${await vapidJWT(env, u.origin)}, k=${env.VAPID_PUBLIC}`, TTL: "21600", Urgency: "normal", "Content-Length": "0" } });
      if (r.status !== 404 && r.status !== 410) keep.push(ep);
      if (r.status >= 200 && r.status < 300) sent++;
    } catch (e) { keep.push(ep); }
  }));
  if (keep.length !== subs.length) await env.SIGNAL.put("pushsubs", JSON.stringify(keep));
  return { sent, devices: subs.length };
}

/**
 * The live line to the TVs. GitHub Pages takes 30-50 s to rebuild and the boards only
 * look once a minute, so a publish used to take up to two minutes to show. Now it is
 * also sent down these sockets the moment it is saved.
 *
 * Sockets hibernate and pings are answered without waking the object, so idle TVs
 * cost next to nothing. If this is ever down, the boards still poll as before.
 */
export class LiveBoard {
  constructor(state) {
    this.state = state;
    state.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
  }

  async fetch(request) {
    if (request.headers.get("Upgrade") === "websocket") {
      if (this.state.getWebSockets().length >= 200) return new Response("Full", { status: 503 });
      const pair = new WebSocketPair();
      this.state.acceptWebSocket(pair[1]);
      // A TV that was reconnecting at the moment of a publish must not miss it.
      const last = await this.state.storage.get("last");
      if (last) pair[1].send(this.frame(last));
      return new Response(null, { status: 101, webSocket: pair[0] });
    }
    // Only the publish route below reaches this; the public /live route is upgrade-only.
    const { taps } = await request.json();
    const last = { taps, at: Date.now() };          // taps null = "go back to reading the website"
    await this.state.storage.put("last", last);
    let sent = 0;
    for (const ws of this.state.getWebSockets()) {
      try { ws.send(this.frame(last)); sent++; } catch (e) {}
    }
    return new Response(JSON.stringify({ sent }));
  }

  frame(last) {
    return '{"age":' + (Date.now() - last.at) + ',"taps":' + (last.taps || "null") + "}";
  }

  webSocketMessage() {}
  webSocketClose(ws, code) { try { ws.close(code === 1005 || code === 1006 ? 1000 : code); } catch (e) {} }
  webSocketError() {}
}

const liveStub = (env) => env.LIVE.get(env.LIVE.idFromName("board"));

/** Send a saved list to every TV. Never throws: the list is already safe on GitHub. */
async function pushLive(env, files) {
  try {
    const f = files.find((x) => x.path === "taps.json");
    if (!f) return 0;
    // A new background photo only exists once Pages has rebuilt, so that one goes the slow way.
    const slow = files.some((x) => x.path === "bgphoto.json");
    const taps = slow ? null : JSON.stringify(JSON.parse(f.content));
    const r = await liveStub(env).fetch("https://live/", { method: "POST", body: JSON.stringify({ taps }) });
    return slow ? 0 : (await r.json()).sent;
  } catch (e) { console.log("live push failed", String(e)); return 0; }
}

export default {
  async fetch(request, env) {
    const cors = corsHeaders(env, request);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors });
    }
    const url = new URL(request.url);
    const route = url.pathname.replace(/\/+$/, "");

    // The TV polls this a few times a minute; it only ever reads a timestamp.
    // Every TV polls every 10s, and each KV read counts against the free 100k/day (12-13: it ran out).
    // So the signal is shared through the edge cache for 8s: a room of TVs costs one read, not one each.
    if (route === "/laugh" && request.method === "GET") {
      const cache = caches.default, key = new Request("https://ontap-cache.local/laugh");
      let sig = null;
      try { const hit = await cache.match(key); if (hit) sig = await hit.json(); } catch (e) {}
      if (!sig) {
        try { sig = readLaugh((await env.SIGNAL.get("laugh")) || "0:0"); }
        catch (e) { sig = { t: 0, n: 0, quiet: 1 }; }           // out of reads: a calm "nothing new", not an error
        try { await cache.put(key, new Response(JSON.stringify(sig), { headers: { "Content-Type": "application/json", "Cache-Control": "max-age=8" } })); } catch (e) {}
      }
      return json(sig, 200, { ...cors, "Cache-Control": "no-store" });
    }

    if (route === "/live") {
      if (request.headers.get("Upgrade") !== "websocket") return json({ ok: false, error: "WebSocket only" }, 426, cors);
      return liveStub(env).fetch(request);
    }

    // Phone alerts: the public key, and the message a push is about (the app shows it).
    if (route === "/push/key" && request.method === "GET") return json({ key: env.VAPID_PUBLIC || "" }, 200, cors);
    if (route === "/push/latest" && request.method === "GET") {
      let m = {}; try { m = JSON.parse((await env.SIGNAL.get("pushmsg")) || "{}"); } catch (e) {}
      return json(m, 200, { ...cors, "Cache-Control": "no-store" });
    }

    // The hourly schedule, plus when it last fired, for the phone remote.
    if (route === "/auto" && request.method === "GET") {
      const auto = await readAuto(env);
      return json({ ...auto, hour: localHour(new Date(), AUTO_TZ), tz: AUTO_TZ, now: Date.now() },
                  200, { ...cors, "Cache-Control": "no-store" });
    }

    // The picture for the photo gag (laughimg), and the one that rides in the
    // hourly rotation (gagimg). Both live in KV, not the public repo.
    if ((route === "/laughimg" || route === "/gagimg") && request.method === "GET") {
      const uri = await env.SIGNAL.get(route.slice(1));
      const m = uri && /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(uri);
      if (!m) return new Response("no picture", { status: 404, headers: cors });
      const bin = atob(m[2]);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return new Response(bytes, { status: 200, headers: { ...cors, "Content-Type": m[1], "Cache-Control": "no-store" } });
    }

    // ---- keg levels -------------------------------------------------------
    // Anyone's sensors are welcome: load cells, flow meters, a Plaato, Home
    // Assistant, a bare ESP32. The contract is a percentage — and where a device
    // can only report what it actually measures (litres, kilograms), the sum is
    // done here so the firmware stays dumb. See SENSORS.md.
    if (route === "/levels" && request.method === "GET") {
      const raw = (await env.SIGNAL.get("levels")) || "{}";
      let taps = {};
      try { taps = JSON.parse(raw); } catch (e) {}
      return json({ taps, now: Date.now() }, 200, { ...cors, "Cache-Control": "no-store" });
    }

    // GET is allowed for reporting too: plenty of small firmwares can manage a URL
    // with a query string and nothing more.
    if (route === "/level" && request.method === "GET") {
      return storeLevels(env, cors, [Object.fromEntries(url.searchParams)],
                         url.searchParams.get("token"));
    }

    if (request.method !== "POST") {
      return json({ ok: false, error: "POST only" }, 405, cors);
    }

    let body;
    try {
      body = await request.json();
    } catch (e) {
      return json({ ok: false, error: "Bad JSON" }, 400, cors);
    }

    // A password is optional. Leave the APP_PASSWORD secret unset and the editor
    // needs no sign-in at all; set it later and the editor adapts on its own.
    if (env.APP_PASSWORD) {
      if (!safeEqual(body.password, env.APP_PASSWORD)) {
        await sleep(1000); // blunt the value of guessing
        return json({ ok: false, error: "Wrong password" }, 401, cors);
      }
    }

    if (route === "/check") return json({ ok: true }, 200, cors);

    // A phone turned alerts on in the app: remember where to reach it.
    if (route === "/push/sub") {
      const ep = body.sub && body.sub.endpoint;
      if (!okEndpoint(ep)) return json({ ok: false, error: "Bad subscription" }, 400, cors);
      const subs = await readSubs(env);
      if (subs.indexOf(ep) === -1) { subs.push(ep); while (subs.length > 25) subs.shift(); await env.SIGNAL.put("pushsubs", JSON.stringify(subs)); }
      return json({ ok: true, devices: subs.length }, 200, cors);
    }
    // Send an alert to every phone that turned them on. Owner-only: needs the PUSH_ADMIN secret.
    if (route === "/push/send") {
      if (!env.PUSH_ADMIN || !safeEqual(body.admin, env.PUSH_ADMIN)) { await sleep(800); return json({ ok: false, error: "Not allowed" }, 403, cors); }
      const title = String(body.title || "Tap List").slice(0, 60), msg = String(body.msg || "").slice(0, 200);
      return json({ ok: true, ...(await pushAll(env, title, msg)) }, 200, cors);
    }

    // POST form: one reading, or a batch. Its own token, so a sensor on the shed
    // wall can never publish a beer list even if someone pulls the device apart.
    if (route === "/level") {
      const readings = Array.isArray(body.readings) ? body.readings
                     : Array.isArray(body) ? body : [body];
      return storeLevels(env, cors, readings, body.token);
    }

    // Stage a picture for the photo gag: {"image": "data:image/jpeg;base64,..."}.
    // {"image": null} deletes it.
    // Same for the rotation picture at /gagimg.
    if (route === "/laughimg" || route === "/gagimg") {
      const key = route.slice(1);
      if (body.image === null) { await env.SIGNAL.delete(key); return json({ ok: true }, 200, cors); }
      if (typeof body.image !== "string" || !/^data:image\/(jpeg|png|webp);base64,/.test(body.image)) {
        return json({ ok: false, error: "image must be a jpeg/png/webp data URI" }, 400, cors);
      }
      if (body.image.length > 3000000) return json({ ok: false, error: "Picture too big" }, 400, cors);
      await env.SIGNAL.put(key, body.image);
      return json({ ok: true }, 200, cors);
    }

    // Fired from the laptop or the phone remote; the TV picks it up on its next poll.
    if (route === "/laugh") {
      const sig = await fireLaugh(env, body);
      return json({ ok: true, ...sig }, 200, cors);
    }

    // The hourly schedule: { on: true, from: 11, to: 23 } (hours in Perth time,
    // from/to null = any time). Only the three settings change; counters are kept.
    if (route === "/auto") {
      const auto = await readAuto(env);
      if (body.on !== undefined) auto.on = !!body.on;
      const hour = (v) => (v === null || v === "" ? null
                          : Number.isInteger(Number(v)) && Number(v) >= 0 && Number(v) <= 23 ? Number(v) : undefined);
      if (body.from !== undefined) { const h = hour(body.from); if (h === undefined) return json({ ok: false, error: "from must be 0-23" }, 400, cors); auto.from = h; }
      if (body.to !== undefined)   { const h = hour(body.to);   if (h === undefined) return json({ ok: false, error: "to must be 0-23" }, 400, cors);   auto.to = h; }
      await env.SIGNAL.put("auto", JSON.stringify(auto));
      return json({ ok: true, ...auto, hour: localHour(new Date(), AUTO_TZ), tz: AUTO_TZ }, 200, cors);
    }

    if (route === "/publish") {
      const files = Array.isArray(body.files) ? body.files : [];
      if (!files.length) return json({ ok: false, error: "Nothing to publish" }, 400, cors);

      for (const f of files) {
        if (!f || typeof f.path !== "string" || typeof f.content !== "string") {
          return json({ ok: false, error: "Bad file entry" }, 400, cors);
        }
        // Only ever touch the tap list's own files.
        if (!/^(taps\.json|bgphoto\.json)$/.test(f.path)) {
          return json({ ok: false, error: "Not allowed: " + f.path }, 400, cors);
        }
        if (f.content.length > 3_000_000) {
          return json({ ok: false, error: "Too big: " + f.path }, 413, cors);
        }
      }

      for (const f of files) {
        const r = await putFile(env, f.path, f.content, body.message);
        if (!r.ok) return json({ ok: false, error: r.error }, 502, cors);
      }
      const live = await pushLive(env, files);
      // The useful alert the app offers: the list is live (at most one per 30 min, only if a phone opted in)
      if (env.VAPID_PUBLIC && files.some((f) => f.path === "taps.json")) {
        try {
          const last = Number(await env.SIGNAL.get("pushpub")) || 0;
          if (Date.now() - last > 30 * 60 * 1000 && (await readSubs(env)).length) {
            await env.SIGNAL.put("pushpub", String(Date.now()));
            await pushAll(env, "Beer list is live \u{1F37A}", "Your changes are showing on the TVs now.");
          }
        } catch (e) {}
      }
      return json({ ok: true, live }, 200, cors);
    }

    return json({ ok: false, error: "Unknown route" }, 404, cors);
  },

  // Cron (wrangler.toml): the top of every hour. One line in `wrangler tail` says
  // whether it fired, so a quiet board can be told apart from a broken one.
  async scheduled(event, env, ctx) {
    const r = await autoLaugh(env, new Date(event.scheduledTime || Date.now()));
    console.log("auto-laugh", JSON.stringify(r));
  },
};
