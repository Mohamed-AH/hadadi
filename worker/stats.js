/* POST /api/event: anonymous counters (site/js/count.js). Same-origin only, small body, always 204, so a broken counter never shows.
     {"c": [[kind, key, n], …]}   a batch: listens and downloads go to D1 stats_daily, the rest to stats_counts (KINDS below)
     {"id": …, "e": "play" | "download"}   one listen or download: pages still open with the script from before the batches
   Nothing about the visitor is stored: every row is a daily total. With a visit, the country Cloudflare sees is added to its own total.
   The day's writes stop at DAY_CAP: past the D1 free limit (100,000 rows a day for the whole account) every query fails until
   midnight UTC, the contact form and the admin portal too. */
const LESSON = /^(h_haddadi7|masothrbj47)-\d{1,7}$|^p-[0-9a-f]{10}$/;   // lessons with audio
const ANY = /^[\w-]{1,40}$/;                                             // any lesson id, videos too
const one = (...a) => k => a.includes(k) ? k : "";
const re = r => k => r.test(k) ? k : "";
/* a search as typed, without what could name a person: no address, link or long number */
const DIGITS = /[0-9٠-٩۰-۹]/g;
export const searchWord = s => {
  s = String(s).normalize("NFKC").replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g, " ").replace(/[\u064b-\u0652\u0670\u0640]/g, "").replace(/\s+/g, " ").trim().toLowerCase();
  return s.length < 2 || s.length > 60 || /[@<>]|https?:|www\.|\.(com|net|org)\b/.test(s) || (s.match(DIGITS) || []).length > 4 ? "" : s;
};
/* kind: [the key as stored ("" = refused), the most one batch may add] */
export const KINDS = {
  visit: [one("new", "back"), 1],                                    // one per browser per day (the browser itself remembers)
  src: [one("direct", "search", "telegram", "whatsapp", "youtube", "x", "facebook", "other"), 1],
  dev: [one("phone", "computer"), 1], lang: [one("ar", "en"), 1],
  open: [re(ANY), 3], page: [re(/^\/(?:[a-z]{2,20}\/(?:[\w-]{1,60}\/)?)?$/), 5],   // a lesson's page; any other page (without /en)
  finish: [re(LESSON), 3], sec: [re(LESSON), 14400],                 // heard to the end; seconds of audio played
  video: [re(ANY), 3], pdf: [re(/^[a-z0-9-]{1,60}$/), 3],
  search: [searchWord, 3], nores: [searchWord, 3],                   // words searched for; the ones with no result
  nf: [re(/^\/[^\s?#@<>]{0,99}$/), 3], fail: [re(LESSON), 3],         // pages not found; audio that did not play
};
const FORGET = ["search", "nores", "nf"], KEEP_DAYS = 90;            // typed by visitors: deleted after 90 days
export const DAY_CAP = 20000, MAX_ITEMS = 60, MAX_BODY = 8192;
const none = () => new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
let full = "";   // the day this Worker instance saw the cap reached: no more queries until the next day

/* the request body -> { daily: [[lesson, event, n]], counts: [[kind, key, n]] }, each key once, everything else dropped */
export function clean(b) {
  if (b && !b.c && LESSON.test(String(b.id)) && (b.e === "play" || b.e === "download")) b = { c: [[b.e, b.id, 1]] };
  const daily = new Map(), counts = new Map();
  for (const it of (b && Array.isArray(b.c) ? b.c : []).slice(0, MAX_ITEMS)) {
    if (!Array.isArray(it) || typeof it[0] !== "string" || typeof it[1] !== "string" || !Number.isInteger(it[2]) || it[2] < 1) continue;
    const [kind, raw, n] = it, d = kind === "play" || kind === "download";
    if (!d && !Object.hasOwn(KINDS, kind)) continue;
    const key = d ? (LESSON.test(raw) ? raw : "") : KINDS[kind][0](raw), max = d ? 3 : KINDS[kind][1];
    if (!key) continue;
    const m = d ? daily : counts, k = kind + " " + key, was = m.get(k);
    m.set(k, [kind, key, Math.min((was ? was[2] : 0) + n, max)]);
  }
  return { daily: [...daily.values()].map(([e, id, n]) => [id, e, n]), counts: [...counts.values()] };
}

export async function event(req, env, now = new Date()) {
  if (req.method !== "POST") return new Response(null, { status: 405, headers: { allow: "POST" } });
  const url = new URL(req.url), site = req.headers.get("sec-fetch-site"), origin = req.headers.get("origin");
  let same = site === "same-origin";
  if (!same && origin) { try { same = new URL(origin).host === url.host; } catch {} }
  if (!same || !env.DB || +req.headers.get("content-length") > MAX_BODY) return none();
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Riyadh", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  if (full === day) return none();
  let daily, counts;
  try { const t = await req.text(); if (t.length > MAX_BODY) return none(); ({ daily, counts } = clean(JSON.parse(t))); } catch { return none(); }
  if (!daily.length && !counts.length) return none();
  if (counts.some(c => c[0] === "visit")) { const cc = String(req.cf?.country || ""); if (/^[A-Z]{2}$/.test(cc) && cc !== "XX") counts.push(["cc", cc, 1]); }
  const db = env.DB;
  const plays = daily.map(([id, e, n]) => db.prepare("INSERT INTO stats_daily (day, lesson_id, event, n) VALUES (?,?,?,?) ON CONFLICT(day, lesson_id, event) DO UPDATE SET n = n + excluded.n").bind(day, id, e, n));
  let used = null, ready = true;
  try { used = await db.prepare("SELECT n FROM stats_counts WHERE day=? AND kind='used' AND key=''").bind(day).first(); }
  catch (e) { ready = false; console.error("event: stats_counts:", e && e.message); }   // before migration 0004 is run: listens and downloads as before
  if (used && used.n >= DAY_CAP) { full = day; return none(); }
  const add = db.prepare("INSERT INTO stats_counts (day, kind, key, n) VALUES (?,?,?,?) ON CONFLICT(day, kind, key) DO UPDATE SET n = n + excluded.n");
  const list = [...plays];
  if (ready) {
    list.push(...counts.map(([k, key, n]) => add.bind(day, k, key, n)), add.bind(day, "used", "", plays.length * 3 + counts.length + 1));   // rows written (a new listen row also writes its two indexes)
    if (!used) list.push(db.prepare(`DELETE FROM stats_counts WHERE day < ? AND kind IN (${FORGET.map(() => "?").join(",")})`)   // the first count of a day tidies up
      .bind(new Date(Date.parse(day) - KEEP_DAYS * 864e5).toISOString().slice(0, 10), ...FORGET));
  }
  try { if (list.length) await db.batch(list); } catch (e) { console.error("event:", e && e.message); }
  return none();
}
