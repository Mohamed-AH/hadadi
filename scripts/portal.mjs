/* The admin portal's published content (phase B3), merged by scripts/build.mjs over the Telegram import.
   Source, in order: PORTAL_JSON=<file> (tests) · on Cloudflare's build (WORKERS_CI=1) the live snapshot at PORTAL_URL
   (default: PORTAL_URLS below, served by worker/admin/publish.mjs) · otherwise none (local builds).
   404 = nothing published yet. Anything else that is not a valid snapshot stops the build, so a deploy never drops portal content. */
import fs from "node:fs";

/* workers.dev first: it is the same Worker and sits outside the zone's bot and WAF rules, which could challenge a build server */
export const PORTAL_URLS = ["https://hadadi.emah84.workers.dev/api/published", "https://h-haddadi.com/api/published"];
const MEDIA_URL = /^https:\/\/media\.h-haddadi\.com\/audio\/[0-9a-f]{16}\.(m4a|mp3)$/;

export function checkSnapshot(s) {
  if (!s || typeof s !== "object" || s.v !== 1 || typeof s.media !== "object" || !s.media || !Array.isArray(s.lessons)) throw new Error("portal snapshot: unexpected shape");
  const media = {}, lessons = [];
  for (const [tg0, m] of Object.entries(s.media)) {
    const tg = tg0.replace("https://t.me/masothrbj47/", "https://t.me/Aqar8/");   // the second channel's real username (2026-11-20)
    if (/^https:\/\/t\.me\/[\w]+\/\d+$/.test(tg) && m && MEDIA_URL.test(m.url)) media[tg] = { url: m.url, key: m.key, size: m.size, duration: Number.isInteger(m.duration) ? m.duration : 0 };
  }
  for (const l of s.lessons) {
    if (!l || !/^p-[0-9a-f]{10}$/.test(l.id) || typeof l.title !== "string" || !l.title || typeof l.series !== "string" || !MEDIA_URL.test(l.src)) continue;
    const x = { id: l.id, title: l.title.slice(0, 200), series: l.series, kind: "audio", src: l.src, tg: "", date: /^\d{4}-\d{2}-\d{2}$/.test(l.date) ? l.date : "",
      duration: Number.isInteger(l.duration) && l.duration > 0 ? l.duration : 0 };
    if (/^\d{4}-\d{1,2}-\d{1,2}$/.test(l.hd || "")) x.hd = l.hd;
    lessons.push(x);
  }
  return { id: s.id || 0, at: s.at || "", media, lessons };
}

export async function loadPortal(env = process.env, fetcher = globalThis.fetch) {
  if (env.PORTAL_JSON) return checkSnapshot(JSON.parse(fs.readFileSync(env.PORTAL_JSON, "utf8")));
  if (env.WORKERS_CI !== "1" && !env.PORTAL_URL) return null;
  const errors = [];
  for (const url of env.PORTAL_URL ? [env.PORTAL_URL] : PORTAL_URLS) {
    let r = null, last;
    for (let i = 0; i < 3; i++) {                               // a short retry for a network blip; never silently continue
      try { r = await fetcher(url, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(20000) }); if (r.status < 500) break; last = "HTTP " + r.status; }
      catch (e) { last = e.message; r = null; }
      if (i < 2) await new Promise(ok => setTimeout(ok, (env.PORTAL_RETRY_MS ?? 2000) * (i + 1)));
    }
    if (!r || r.status >= 500) { errors.push(`${url}: ${last}`); continue; }
    /* 404: nothing published yet, or (HTML 404) the deployed Worker predates /api/published, so no portal content is live either */
    if (r.status === 404) { console.log("portal: nothing published yet"); return null; }
    if (!r.ok || !/json/.test(r.headers.get("content-type") || "")) { errors.push(`${url}: answered ${r.status} ${r.headers.get("content-type") || ""}`); continue; }
    return checkSnapshot(await r.json());
  }
  throw new Error("portal snapshot unavailable, stopping the build so the site keeps its portal content: " + errors.join("; "));
}

/* The Telegram post of a lesson first added in the portal (2026-12-04: the 4 Dec khutba went up in the portal, and the channel posts
   the same recording later): same series, same day (the same Hijri date, else posted that day or the next) and, when both lengths
   are known, the same length within 10% or 2 minutes. A post with no Hijri date of its own may also come later in the week
   (2026-12-07: the team posted the Friday khutba on Monday as a bare file, «خطبة_الدفاع_عن_بلاد_الحرمين_….m4a»): up to 7 days
   after the portal lesson's day, but then both lengths must be known and agree within 5% or 1 minute.
   Only a single such post counts (two would be the parts of one sitting). */
const DAY = 864e5;
export function samePortalLesson(p, lessons) {
  const near = (a, b, pct, s) => Math.abs(a - b) <= Math.max(s, pct * Math.max(a, b));
  const hits = lessons.filter(l => {
    if (l.series !== p.series || /^p-/.test(l.id)) return false;
    if (p.hd && l.hd) return p.hd === l.hd && (!p.duration || !l.duration || near(p.duration, l.duration, 0.1, 120));
    const d = p.date && l.date ? Date.parse(l.date) - Date.parse(p.date) : NaN;
    if (d >= 0 && d <= DAY) return !p.duration || !l.duration || near(p.duration, l.duration, 0.1, 120);
    return d > DAY && d <= 7 * DAY && p.duration > 0 && l.duration > 0 && near(p.duration, l.duration, 0.05, 60);
  });
  return hits.length === 1 ? hits[0] : null;
}

/* -> { media, lib }: portal audio over media.json (the portal wins for the same post), new lessons appended to their series.
   When the channel later posts a lesson that was added in the portal, the portal lesson stays (its page is already live and shared)
   and takes the post's Telegram link; the Telegram copy is left out, so the lesson is never listed twice. */
export function mergePortal(lib, media, portal) {
  if (!portal) return { lib, media };
  const series = new Set((lib.series || []).map(s => s.id)), ids = new Set((lib.lessons || []).map(l => l.id));
  const add = portal.lessons.filter(l => series.has(l.series) && !ids.has(l.id));
  const dropped = portal.lessons.length - add.length;
  const twins = new Set();
  const added = add.map(p => { const t = samePortalLesson(p, lib.lessons || []); if (!t || twins.has(t.id)) return p; twins.add(t.id); return { ...p, tg: t.tg || "" }; });
  console.log(`portal: publish #${portal.id} (${portal.at}): ${Object.keys(portal.media).length} audio, ${add.length} added lessons` + (dropped ? `, ${dropped} skipped (unknown series)` : "") +
    (twins.size ? `, ${twins.size} Telegram copies left out (${[...twins].join(", ")})` : ""));
  return { media: { ...(media || {}), ...portal.media }, lib: { ...lib, lessons: [...(lib.lessons || []).filter(l => !twins.has(l.id)), ...added] } };
}
