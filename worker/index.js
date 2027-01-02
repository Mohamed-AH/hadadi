/* Serves the static site (dist/, via the ASSETS binding) and three dynamic routes (/health and /bot are below):
   /dl/<16 hex>?n=<title>  ->  R2 object audio/<hex>.m4a with Content-Disposition: attachment, so the lesson page's
   «تحميل» button saves the file under the lesson's title instead of opening it in a new tab (cross-origin `download` is ignored). */
import { webhook } from "./bot.js";
import { contact } from "./contact.js";
import { admin, ADMIN_HOST } from "./admin/index.mjs";
import { published } from "./admin/publish.mjs";
import { event } from "./stats.js";
import { syncReport } from "./sync_report.js";

const KEY = /^\/dl\/([0-9a-f]{16})$/;
const BAD = /[\u0000-\u001f\u007f‎‏‪-‮⁦-⁩/\\:*?"<>|]/g;

export const fileName = n => (String(n || "").replace(BAD, " ").replace(/\s+/g, " ").trim().slice(0, 120).trim() || "lesson") + ".m4a";
export const disposition = name => `attachment; filename="lesson.m4a"; filename*=UTF-8''` +
  encodeURIComponent(name).replace(/['()]/g, c => "%" + c.charCodeAt(0).toString(16).toUpperCase());

/* Timer (Cloudflare cron triggers in wrangler.jsonc, UTC): GitHub drops most scheduled Actions runs, so the Worker starts them
   through the API instead. Needs the secret GH_TOKEN (fine-grained token, this repo only, Actions: read and write). */
export const REPO = "Mohamed-AH/hadadi";
export const JOBS = {};   // no timers yet (the announcements bot and a YouTube sync can be added later, as on the Jabri site)
export async function dispatch(workflow, env, fetcher = fetch) {
  if (!env.GH_TOKEN) { console.log("GH_TOKEN is not set: not starting " + workflow); return 0; }
  const r = await fetcher(`https://api.github.com/repos/${REPO}/actions/workflows/${workflow}/dispatches`, { method: "POST",
    headers: { authorization: "Bearer " + env.GH_TOKEN, accept: "application/vnd.github+json", "user-agent": "hadadi-timer",
      "x-github-api-version": "2022-11-28", "content-type": "application/json" }, body: JSON.stringify({ ref: "main" }) });
  console.log(workflow + ": " + r.status);
  if (r.status !== 204) throw new Error(`${workflow}: GitHub answered ${r.status} ${await r.text()}`);
  return r.status;
}

/* /health for an uptime monitor: 200 when the home page, the lesson data, the audio (R2 bucket, and one file through the public
   media domain) and the D1 database (binding DB, the admin portal's) all answer, else 503. "lessons" = the count in library.json
   (left out when it can't be read). The body says which part failed; nothing secret in it. */
export const MEDIA_HOST = "https://media.h-haddadi.com";   // the R2 bucket hadadi-media's public domain
export async function health(env, fetcher = fetch) {
  const t = () => AbortSignal.timeout(8000);
  const check = async f => { try { return await f() ? "ok" : "fail"; } catch (e) { return "fail"; } };
  let lib = null;   // /data/library.json, fetched once: its status is the data check, its lessons the count
  const r = {
    site: await check(async () => (await env.ASSETS.fetch(new Request("https://hadadi.emah84.workers.dev/"))).ok),
    data: await check(async () => (lib = await env.ASSETS.fetch(new Request("https://hadadi.emah84.workers.dev/data/library.json"))).ok),
  };
  let lessons;
  if (r.data === "ok") try { const n = (await lib.json()).lessons?.length; if (Number.isInteger(n)) lessons = n; } catch (e) {}
  let key = "";
  r.audio_bucket = await check(async () => (key = (await env.MEDIA.list({ prefix: "audio/", limit: 1 })).objects[0]?.key || ""));
  r.audio_public = key ? await check(async () => (await fetcher(`${MEDIA_HOST}/${key}`, { method: "HEAD", signal: t() })).ok) : "fail";
  r.d1 = await check(async () => (await env.DB.prepare("SELECT 1 AS ok").first())?.ok === 1);   // the admin portal's database
  r.timer = env.GH_TOKEN ? "ok" : "no GH_TOKEN";   // informational: the bot and YouTube sync still have GitHub's own schedules
  const ok = ["site", "data", "audio_bucket", "audio_public", "d1"].every(k => r[k] === "ok");
  return new Response(JSON.stringify({ ok, ...r, ...(lessons === undefined ? {} : { lessons }), time: new Date().toISOString() }), { status: ok ? 200 : 503,
    headers: { "content-type": "application/json", "cache-control": "no-store", "x-content-type-options": "nosniff" } });
}

/* /videos/<file>: a static asset with byte ranges (static assets always answer 200 with the whole file; Safari on iPhone plays a
   video only from a server that answers 206, and no browser can seek without it). One range; anything else gets the whole file. */
export async function video(req, env) {
  const res = await env.ASSETS.fetch(req);
  if (res.status !== 200 || (req.method !== "GET" && req.method !== "HEAD")) return res;
  const h = new Headers(res.headers); h.set("accept-ranges", "bytes");
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range") || ""), ifr = req.headers.get("if-range");
  if (req.method === "HEAD" || !m || !(m[1] || m[2]) || (ifr && ifr !== h.get("etag"))) return new Response(res.body, { status: 200, headers: h });
  const buf = await res.arrayBuffer(), size = buf.byteLength;
  const from = m[1] ? +m[1] : Math.max(0, size - +m[2]), to = m[1] && m[2] ? Math.min(+m[2], size - 1) : size - 1;
  if (from >= size || from > to) { h.delete("content-length"); h.set("content-range", `bytes */${size}`); return new Response(null, { status: 416, headers: h }); }
  h.set("content-range", `bytes ${from}-${to}/${size}`); h.set("content-length", String(to - from + 1));
  return new Response(new Uint8Array(buf, from, to - from + 1), { status: 206, headers: h });
}

export default {
  async scheduled(event, env) {
    const wf = JOBS[event.cron];
    if (wf) await dispatch(wf, env);
  },

  async fetch(req, env) {
    const url = new URL(req.url), m = KEY.exec(url.pathname);
    if (ADMIN_HOST.test(url.hostname)) {   // admin.h-haddadi.com: the portal (worker/admin/), behind Cloudflare Access
      if (url.pathname === "/") return Response.redirect(url.origin + "/admin/", 302);
      if (/^\/admin(\/|$)/.test(url.pathname)) return admin(req, env);
    }
    if (url.pathname === "/" || url.pathname.startsWith("/admin")) return env.ASSETS.fetch(req);   // the public site: / is only here for the redirect above
    if (url.pathname === "/health") return health(env);
    if (url.pathname === "/api/contact") return contact(req, env);   // the «تواصل معنا» form (worker/contact.js)
    if (url.pathname === "/api/event") return event(req, env);       // anonymous listening counters (worker/stats.js)
    if (url.pathname === "/api/published") return published(env);   // the portal's last Publish, read by the Cloudflare build (scripts/portal.mjs)
    if (url.pathname === "/api/sync-report") return syncReport(req, env);   // the sync job's report, emailed to the team (worker/sync_report.js)
    if (url.pathname === "/bot") return webhook(req, env, { dispatch });   // the announcements bot (Telegram webhook, worker/bot.js)
    if (url.pathname.startsWith("/videos/")) return video(req, env);   // the videos hosted here (data/youtube.json "file")
    if (!m) return env.ASSETS.fetch(req);
    if (req.method !== "GET" && req.method !== "HEAD") return new Response(null, { status: 405, headers: { allow: "GET, HEAD" } });
    const obj = await env.MEDIA.get(`audio/${m[1]}.m4a`);
    if (!obj) return new Response("not found", { status: 404 });
    return new Response(req.method === "HEAD" ? null : obj.body, { headers: {
      "content-type": "audio/mp4", "content-length": String(obj.size), "content-disposition": disposition(fileName(url.searchParams.get("n"))),
      "cache-control": "public, max-age=86400", "x-content-type-options": "nosniff" } });
  },
};
