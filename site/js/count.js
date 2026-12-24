/* Anonymous counting (worker/stats.js -> «الإحصاءات» in the portal): what is opened, heard and searched for, as daily totals.
   No visitor id, cookie or IP: this browser itself remembers (localStorage «seen») that today's visit was counted. Counts wait here and
   go out in one small batch when the page is hidden, or every two minutes while a lesson plays behind a locked screen.
   ?count=off (link in the portal) keeps this device out of the numbers, ?count=on brings it back. */
const q = new Map(), once = new Set();
let off = navigator.webdriver === true, sent = Date.now(), secs = new Map();
const ls = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); return localStorage.getItem(k) === v; } catch { return false; } } };
if (window.__count) off = false;                                       // the tests run in an automated browser
if (ls.get("nocount") === "1") off = true;

export function count(kind, key, n = 1) {
  if (off || !key) return;
  const k = kind + " " + key, was = q.get(k); q.set(k, [kind, key, (was ? was[2] : 0) + n]);
  if (q.size >= 40) flush();
}
/* the same thing twice in one page visit counts once */
export function countOnce(kind, key) { const k = kind + " " + key; if (once.has(k)) return; once.add(k); count(kind, key); }
export function played(id, s) {   // seconds of audio heard
  if (off) return;
  secs.set(id, (secs.get(id) || 0) + s);
  if (document.hidden && Date.now() - sent > 120000) flush();
}
export function flush() {
  for (const [id, s] of secs) { const w = Math.floor(s); if (w) { q.set("sec " + id, ["sec", id, w]); secs.set(id, s - w); } }
  sent = Date.now();
  if (!q.size) return;
  const body = JSON.stringify({ c: [...q.values()] }); q.clear();
  try {
    if (navigator.sendBeacon && navigator.sendBeacon("/api/event", new Blob([body], { type: "application/json" }))) return;
    fetch("/api/event", { method: "POST", headers: { "content-type": "application/json" }, body, keepalive: true }).catch(() => {});
  } catch {}
}

/* where a visit came from: a tag on a shared link (?from=telegram), else the address of the page before; apps often hide it (direct) */
const TAGS = { telegram: "telegram", tg: "telegram", whatsapp: "whatsapp", wa: "whatsapp", youtube: "youtube", yt: "youtube", x: "x" };
const HOSTS = [["telegram", /(^|\.)(t\.me|telegram\.(org|me))$|^org\.telegram\./], ["whatsapp", /(^|\.)(whatsapp\.com|wa\.me|wl\.co)$|^com\.whatsapp/],
  ["youtube", /(^|\.)(youtube\.com|youtu\.be)$/], ["x", /(^|\.)(x\.com|twitter\.com|t\.co)$/], ["facebook", /(^|\.)(facebook\.com|instagram\.com)$/],
  ["search", /(^|\.)(google(\.[a-z]{2,3}){1,2}|bing\.com|duckduckgo\.com|yahoo\.com|yandex\.[a-z]+|ecosia\.org)$|googlequicksearchbox/]];
export function source(ref, tag, own) {
  if (Object.prototype.hasOwnProperty.call(TAGS, tag || "")) return TAGS[tag];
  let h = ""; try { h = new URL(ref).hostname.toLowerCase(); } catch {}
  if (!h || h === own) return "direct";
  const m = HOSTS.find(([, r]) => r.test(h)); return m ? m[0] : "other";
}

/* called once at start. Takes from/count out of the address bar, so a copied link does not carry them on */
export function startCounting(day, lang, note) {
  const u = new URL(location.href), tag = u.searchParams.get("from"), sw = u.searchParams.get("count");
  if (tag !== null || sw !== null) { u.searchParams.delete("from"); u.searchParams.delete("count"); history.replaceState(null, "", u.pathname + u.search + u.hash); }
  if (sw === "off" || sw === "on") { ls.set("nocount", sw === "off" ? "1" : "0"); off = sw === "off"; q.clear(); note(off); }
  const visit = () => {
    if (off || document.hidden || ls.get("seen") === day) return;
    const back = !!(ls.get("seen") || ls.get("pos") || ls.get("last"));   // «pos», «last»: listened here before the counting began
    if (!ls.set("seen", day)) return;                                    // nothing can be remembered: do not count every page as a visit
    count("visit", back ? "back" : "new"); count("src", source(document.referrer, tag, location.hostname)); count("lang", lang);
    count("dev", matchMedia("(pointer:coarse)").matches ? "phone" : "computer");
  };
  visit();
  document.addEventListener("visibilitychange", () => { if (document.hidden) flush(); else visit(); });
  addEventListener("pagehide", flush);
}
