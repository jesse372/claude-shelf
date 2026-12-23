// Pip (pip.jessechance.com): Jesse's private app for his bird. One page (page.html, appkit look), signed in with
// Jesse's normal login (shared friend-auth, same AUTH KV as app.jessechance.com). Owner only: nobody else gets in.
// All of Pip's life is in the pip-world-engine Worker; this Worker only checks the login and passes requests on.
import { createFriendAuth } from "../../../jesse-dash/worker/src/friend-auth.js";
import RAW from "./page.html";
import AKCSS from "../../../appkit/appkit.css";

const ORIGIN = "https://pip.jessechance.com";
const HTMLH = { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex", "Referrer-Policy": "no-referrer" };
const J = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
const redirect = (loc) => new Response("", { status: 302, headers: { Location: loc } });
const ICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#157f86"/><stop offset=".6" stop-color="#2bb39a"/><stop offset="1" stop-color="#e8b96a"/></linearGradient></defs><rect width="512" height="512" rx="112" fill="url(#g)"/><ellipse cx="250" cy="300" rx="120" ry="130" fill="#f3e5bf"/><circle cx="262" cy="190" r="86" fill="#f5e7c6"/><circle cx="232" cy="176" r="13" fill="#283b37"/><circle cx="300" cy="176" r="13" fill="#283b37"/><path d="M252 204l28 0-14 34z" fill="#e3a064"/></svg>`;
const MARK = (s) => `<span style="display:inline-block;width:${s}px;height:${s}px">${ICON.replace("<svg ", `<svg width="${s}" height="${s}" `)}</span>`;
const FA = createFriendAuth({
  app: "pip", name: "PIP", shortName: "Pip", domain: "pip.jessechance.com", cookieDomain: "", cookieName: "pip_sid", rpId: "jessechance.com",
  ios: {}, mailFrom: "Jesse <login@jessechance.com>", themeKey: "pip_theme", logoHtml: MARK,
  css: { bg: "#06161a", panel: "#0f2a2f", panel2: "#153a3f", line: "#1f4a4f", tx: "#ffffff", mut: "#a9cfc9", acc: "#ffb347", acc2: "#ff7e6b", grn: "#5ef0cf", amb: "#ffd27a", red: "#ff6b86",
    font: "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif", display: "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif", radius: "14px", darkDefault: true, btnText: "#1b1205", fontLink: "",
    dark: { bg: "#06161a", panel: "#0f2a2f", panel2: "#153a3f", line: "#1f4a4f", tx: "#ffffff", mut: "#a9cfc9", acc: "#ffb347", acc2: "#ff7e6b", grn: "#5ef0cf", amb: "#ffd27a", red: "#ff6b86" } },
});
const isOwner = (s) => !!s && s.role === "owner" && !s.redact;
const PAGE = RAW.replace("/*APPKIT*/", () => AKCSS);
// What the app may ask the engine to do. Everything else (leases, commits, usage reports) is the Mac runner's business.
const ROUTES = { "/snapshot": "GET", "/places": "GET", "/money": "GET", "/message": "POST", "/gift": "POST", "/answer": "POST", "/takeback": "POST", "/promise": "POST", "/pause": "POST", "/rename": "POST", "/undo": "POST" };

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url), p = url.pathname;
    try {
      if (p === "/icon.svg") return new Response(ICON, { headers: { "Content-Type": "image/svg+xml", "Cache-Control": "public, max-age=86400" } });
      if (p === "/manifest.json") return J({ name: "Pip", short_name: "Pip", start_url: "/", scope: "/", display: "standalone", background_color: "#06161a", theme_color: "#06161a",
        icons: [{ src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" }, { src: "/icon-180.png", sizes: "180x180", type: "image/png" }] });
      const far = await FA.route(request, env, ctx); if (far) return far;
      const session = await FA.readSession(request, env, ctx);
      const api = p.startsWith("/api/");
      if (!session) return api ? J({ error: "Please sign in again." }, 401) : redirect("/login");
      if (!isOwner(session)) return api ? J({ error: "This is Jesse's private app." }, 403) : new Response("This is a private app.", { status: 403, headers: HTMLH });
      if (p === "/") { const g = FA.requireOnboarded(session); if (g) return g; return new Response(PAGE, { headers: HTMLH }); }
      if (api) {
        const route = p.slice(4);
        if (ROUTES[route] !== request.method) return J({ error: "Not found" }, 404);
        if (request.method === "POST") { const o = request.headers.get("origin"); if (o && o !== ORIGIN) return J({ error: "Forbidden" }, 403); }
        if (!env.WORLD_TOKEN) return J({ error: "Pip's world is not connected yet." }, 503);
        const raw = request.method === "POST" ? await request.text() : undefined;
        if (raw && raw.length > 4000) return J({ error: "Too long" }, 413);
        try {
          const r = await env.ENGINE.fetch(new Request("https://pip-world-engine" + route, { method: request.method, headers: { Authorization: "Bearer " + env.WORLD_TOKEN, "Content-Type": "application/json" }, body: raw }));
          return new Response(r.body, { status: r.status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
        } catch { return J({ error: "Pip's world can't be reached right now. Everything is saved." }, 503); }
      }
      return redirect("/");
    } catch (e) {
      console.error(JSON.stringify({ event: "pip_app_error", path: p, message: String(e && e.message || e) }));
      return p.startsWith("/api/") ? J({ error: "Something went wrong. Try again." }, 500) : new Response("Something went wrong. Try again.", { status: 500, headers: HTMLH });
    }
  },
};
