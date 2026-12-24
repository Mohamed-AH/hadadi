/* Browser app. Pages arrive pre-rendered (scripts/build.mjs); this script wires them up and handles client-side navigation. */
import { init, setAnnouncements, todayRiyadh, state, byId, seriesById, secById, ic, safeYt, safeUrl, cleanQuery, oneOf, hashToPath, href, dur, fullTitle, esc, NAME, NAME_EN, PAGE, SECTIONS, count as countAr, itemKind, asVideo, setLang, tr, otherLang, fmtNum } from "./core.js";
import { resolve, searchResults, seriesInfo, seriesList, listenOrder, moreBtn, SERIES_PAGE, ogTitle, coverColor, speedLabel, SPEEDS, CONTACT_MSG } from "./views.js";
import { startCounting, countOnce, played, flush } from "./count.js";

const $ = s => document.querySelector(s);
const app = $("#app"), live = $("#sr-live");
const debounce = (f, ms = 160) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => f(...a), ms); }; };
const SECIDS = SECTIONS.map(s => s.id);
/* this page's language (the build sets <html lang>): English pages live under /en/, and moving between languages is a full page load */
const LANG = setLang(document.documentElement.lang === "en" ? "en" : "ar");
const langOf = p => /^\/en(\/|$)/.test(p) ? "en" : "ar";

/* ───────── Meta (kept in sync on client-side navigation) ───────── */
function applyMeta(p) {
  const url = location.origin + p.path;
  document.title = p.title;
  const set = (sel, attr, v) => { const e = $(sel); if (e) e.setAttribute(attr, v); };
  set("#m-desc", "content", p.description); set("#m-canon", "href", url); set("#m-robots", "content", p.noindex ? "noindex, follow" : "index, follow, max-image-preview:large");
  set("#og-title", "content", ogTitle(p)); set("#og-desc", "content", p.description); set("#og-url", "content", url); set("#og-img", "content", p.image); set("#og-type", "content", p.ogType);
  set("#tw-title", "content", ogTitle(p)); set("#tw-desc", "content", p.description); set("#tw-img", "content", p.image);
  const ld = $("#ld"); if (ld) ld.textContent = JSON.stringify(p.jsonld).replace(/</g, "\\u003c");
}
function markNav(nav) {
  document.querySelectorAll("[data-nav]").forEach(a => {
    const on = a.dataset.nav === nav;
    a.classList.toggle("on", on && !a.classList.contains("bn"));
    if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  });
}

/* ───────── Router ───────── */
let navigated = false;   // true after the first client-side navigation: enables autoplay for audio lessons the user clicked on
export function go(url) { history.pushState(null, "", url); route(false); }
function route(initial) {
  setDrawer(false);
  const u = new URL(location.href);
  if (langOf(u.pathname) !== LANG) { location.reload(); return; }   // history back/forward across languages: the other edition's own page
  if (/^\/en\/sermons\/[^/]+\/$/.test(u.pathname)) { if (!initial) location.reload(); else { markNav("sermons"); countPage({ path: u.pathname }); } return; }   // a translation's text is only in its pre-rendered page
  const p = resolve(u.pathname, u.searchParams);
  const hydrated = initial && app.dataset.route === p.path && p.status === 200;
  if (!hydrated) { app.innerHTML = p.html; app.dataset.route = p.path; applyMeta(p); }
  markNav(p.nav);
  document.querySelectorAll("a[data-alt]").forEach(a => { a.href = otherLang(/404\.html$/.test(p.path) ? (LANG === "en" ? "/en/" : "/") : p.path); });   // the language switch follows the page
  schedView();
  wire(p, !initial);
  countPage(p);
  if (!initial) {
    const h1 = app.querySelector("h1");
    if (h1) { h1.setAttribute("tabindex", "-1"); h1.focus({ preventScroll: true }); }
    live.textContent = p.title;
    scrollTo(0, 0);
    navigated = true;
  }
}
addEventListener("popstate", () => route(false));
/* Anonymous counters (count.js): the page that opened, a «play» after 30 s of real listening, the end of a lesson, downloads. */
function countPage(p) {
  const path = p.path.replace(/^\/en(?=\/)/, "");
  if (p.status === 404) countOnce("nf", location.pathname);
  else if (p.wire && p.wire.t === "lesson") countOnce("open", p.wire.id);
  else countOnce("page", path);
}
document.addEventListener("click", e => {
  const d = e.target.closest("a[download]"), lp = document.getElementById("lp");
  if (d && lp && lp.dataset.id) countOnce("download", lp.dataset.id);
  const pdf = d && /^\/pdf\/([a-z0-9-]+)\.pdf$/.exec(d.pathname); if (pdf) countOnce("pdf", pdf[1]);
}, true);
document.addEventListener("click", e => {
  const a = e.target.closest("a[href]");
  if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  if ((a.target && a.target !== "_self") || a.hasAttribute("download") || a.origin !== location.origin) return;
  if (a.getAttribute("href") === "#") return;
  if (!a.pathname.endsWith("/")) return;                      // files (.pdf, .json …) and the 404 page: normal navigation
  if (langOf(a.pathname) !== LANG || a.pathname.startsWith("/en/sermons/")) return;   // the other language, and the sermon translations (their text is not in the app's data): a real page load
  e.preventDefault();
  if (a.href === location.href) { scrollTo(0, 0); return; }
  go(a.pathname + a.search);
});

/* Weekly schedule: «جديد» comes down when its date passes; on phones the visitor picks cards or a table (remembered) */
function schedView(v) {
  if (v) store.set("schedView", v); else v = store.get("schedView", "cards") === "table" ? "table" : "cards";
  const day = todayRiyadh();
  app.querySelectorAll(".sc-new[data-until]").forEach(b => { if (b.dataset.until < day) b.remove(); });
  app.querySelectorAll(".sched-w").forEach(w => w.classList.toggle("as-table", v === "table"));
  app.querySelectorAll(".sv button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.sv === v)));
}
app.addEventListener("click", e => { const b = e.target.closest(".sv button[data-sv]"); if (b) schedView(b.dataset.sv === "table" ? "table" : "cards"); });

/* ───────── Per-page behaviour ───────── */
function wire(p, byNavigation) {
  const w = p.wire || { t: "none" };
  if (w.t === "home") wireHome();
  else if (w.t === "series") wireSeries(w.id);
  else if (w.t === "search") wireSearch();
  else if (w.t === "lesson") wireLesson(w, byNavigation);
  else if (w.t === "contact") wireContact();
}

/* «تواصل معنا»: Turnstile (Cloudflare's script, loaded only on this page) + a fetch post to /api/contact (worker/contact.js). */
const TS_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
let tsLoad = null;
const loadTurnstile = () => tsLoad || (tsLoad = new Promise((ok, no) => {
  const s = document.createElement("script"); s.src = TS_SRC; s.async = true; s.onload = () => ok(window.turnstile); s.onerror = () => { tsLoad = null; no(new Error("turnstile")); };
  document.head.appendChild(s);
}));
function wireContact() {
  const f = app.querySelector("#cform"), box = app.querySelector("#cf-ts"), st = app.querySelector("#cform-st"), go = app.querySelector("#cform-go");
  if (!f || !box) return;
  const say = (t, ok) => { st.textContent = t; st.className = "cform-st " + (ok ? "ok" : "err"); };
  const back = new URLSearchParams(location.search).get("s");   // result of a form post without JavaScript (worker/contact.js redirects here)
  if (back && Object.hasOwn(CONTACT_MSG, back)) say(CONTACT_MSG[back], back === "sent");
  let wid = null, token = "";
  const dark = document.documentElement.dataset.theme === "dark" || (!document.documentElement.dataset.theme && matchMedia("(prefers-color-scheme: dark)").matches);
  loadTurnstile().then(ts => {   // the box shows only when Cloudflare needs a click (appearance: interaction-only)
    if (!box.isConnected) return;
    wid = ts.render(box, { sitekey: box.dataset.sitekey, language: LANG, theme: dark ? "dark" : "light", appearance: "interaction-only", size: "flexible", callback: t => { token = t; }, "expired-callback": () => { token = ""; }, "error-callback": () => { token = ""; } });
  }).catch(() => say(tr("تعذّر تحميل التحقق. أعد تحميل الصفحة أو حاول لاحقًا.", "The check could not load. Reload the page or try again later."), false));
  f.addEventListener("submit", async e => {
    e.preventDefault();
    const body = f.body.value.trim();
    if (body.length < 5) { say(CONTACT_MSG.body, false); f.body.focus(); return; }
    if (!token) { say(tr("لحظة، يجري التحقق من أنك لست برنامجًا آليًا. أعد الضغط بعد ثوانٍ، أو أكمل المربع إن ظهر فوق زر الإرسال.", "One moment: checking that you are not a robot. Press again in a few seconds, or complete the box if it appears above the button."), false); return; }
    go.disabled = true; say(tr("جارٍ الإرسال…", "Sending…"), true);
    try {
      const r = await fetch("/api/contact", { method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: f.name.value, reply: f.reply.value, body, website: f.website.value, lang: LANG, "cf-turnstile-response": token }) });
      const j = await r.json().catch(() => ({}));
      if (j.ok) { f.reset(); say(CONTACT_MSG.sent, true); }
      else say(CONTACT_MSG[j.error] || CONTACT_MSG.bad, false);
    } catch (err) { say(CONTACT_MSG.down, false); }
    go.disabled = false; token = "";
    try { if (wid !== null) window.turnstile.reset(wid); } catch (err) {}
  });
}

function wireHome() {
  const f = app.querySelector("form.search"); if (!f) return;
  f.addEventListener("submit", e => { e.preventDefault(); const q = cleanQuery(f.q.value); go(href.search(q ? "?q=" + encodeURIComponent(q) : "")); });
}

function pills(container, onPick) {
  if (!container) return;
  container.addEventListener("click", e => {
    const b = e.target.closest(".pill"); if (!b) return;
    container.querySelectorAll(".pill").forEach(x => { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", x === b); });
    onPick(b.dataset.s);
  });
}

/* Series page: search (a number finds that lesson), sort, book and listening filters, 50 rows at a time, this browser's progress
   marks, and «تشغيل السلسلة» / «متابعة» which hand the filtered list to the player as its queue (hosted lessons only). */
function wireSeries(id) {
  const info = seriesInfo(id), q = $("#q"), sort = $("#sort"), only = $("#only"), out = $("#out"), count = $("#count");
  const st = { q: "", sec: "", only: "", sort: oneOf(sort.value, ["new", "old", "num"], "new"), shown: SERIES_PAGE, prog: progress, touched: false };
  let r;
  const paint = () => {
    r = seriesList(info, st);
    count.textContent = countAr(r.count, itemKind(id));
    out.innerHTML = r.html + (r.more ? moreBtn(r.count - st.shown) : "");
  };
  out.addEventListener("click", e => { if (e.target.closest("#more")) { st.shown += SERIES_PAGE; paint(); $("#more")?.focus(); } });
  const again = () => { st.shown = SERIES_PAGE; paint(); };
  q.addEventListener("input", debounce(e => { st.q = cleanQuery(e.target.value); again(); }));
  sort.addEventListener("change", e => { st.sort = oneOf(e.target.value, ["new", "old", "num"], "new"); st.touched = true; again(); });
  if (only) { only.hidden = false; only.addEventListener("change", e => { st.only = oneOf(e.target.value, ["new", "part"], ""); again(); }); }
  pills($("#secs"), s => { st.sec = s; again(); });
  if (info.all.some(l => progress(l.id))) paint();   // the pre-rendered rows get this browser's progress marks
  else r = seriesList(info, st);

  const plays = $("#plays"); if (!plays) return;
  const order = listenOrder(info).filter(l => l.src);
  const resume = $("#resume"), last = byId[store.get("lastIn", {})[id]];
  plays.hidden = !order.length;
  const note = $("#plays-n");
  const vid = info.all.some(l => asVideo(l)), tgl = info.all.some(l => !l.src && !asVideo(l));
  if (note) note.textContent = order.length >= info.all.length ? "" : LANG === "en"
    ? `${countAr(order.length, itemKind(id))} of ${countAr(info.all.length, itemKind(id))} can be played here so far; the rest are ${vid && tgl ? "on Telegram or video recordings" : vid ? "video recordings" : "on Telegram"}.`
    : `يمكن تشغيل ${countAr(order.length, itemKind(id))} هنا من ${countAr(info.all.length, itemKind(id))} حتى الآن، والبقية ${((v, t) => v && t ? "على تيليجرام أو تسجيلات مرئية" : v ? "تسجيلات مرئية" : "على تيليجرام")(vid, tgl)}.`;
  if (last && last.src && last.series === id && !progress(last.id)?.done) {
    resume.hidden = false;
    resume.innerHTML = `${ic("headphones", 17)} ${tr("متابعة", "Continue")}: <span class="rs-t"${LANG === "en" ? ' lang="ar" dir="rtl"' : ""}>${esc(fullTitle(last))}</span>${saved(last.id) ? ` <span class="rs-d">(${tfmt(saved(last.id))})</span>` : ""}`;
    resume.onclick = () => playQueue(order, Math.max(0, order.indexOf(last)), info.s.title);
  }
  $("#play-all").onclick = () => {
    // the list as filtered; in its own order if the visitor picked one, otherwise in listening order
    const pick = new Set(r.items.map(l => l.id));
    const list = (st.touched ? r.items : order.filter(l => pick.has(l.id))).filter(l => l.src);
    if (!list.length) return;
    const first = list.findIndex(l => !progress(l.id)?.done);
    playQueue(list, first < 0 ? 0 : first, info.s.title + (st.q || st.sec || st.only ? tr(" (المختار)", " (selection)") : ""));
  };
}

function wireSearch() {
  const params = new URL(location.href).searchParams;
  const st = { q: cleanQuery(params.get("q")), sec: oneOf(params.get("sec"), SECIDS), sort: oneOf(params.get("sort"), ["new", "old"], "new"), shown: PAGE };
  const out = $("#out"), total = $("#count"), q = $("#q");
  /* counted when the typing stops for 2.5 s, or when a result is opened: whole words, not every letter */
  let sawT = 0, saw = null;
  const searched = () => { clearTimeout(sawT); if (saw) { countOnce("search", saw.q); if (saw.none) countOnce("nores", saw.q); saw = null; } };
  out.addEventListener("click", searched);
  const paint = () => {
    const r = searchResults(st);
    clearTimeout(sawT); saw = st.q.length > 1 ? { q: st.q, none: !r.count && !st.sec } : null; if (saw) sawT = setTimeout(searched, 2500);
    total.textContent = r.count ? countAr(r.count, "result") : "";
    out.innerHTML = r.html + (r.more ? `<button type="button" class="more" id="more">${tr("عرض المزيد", "Show more")}</button>` : "");
    const m = $("#more"); if (m) m.onclick = () => { st.shown += PAGE; paint(); m.blur(); };
    const sp = new URLSearchParams(); if (st.q) sp.set("q", st.q); if (st.sec) sp.set("sec", st.sec); if (st.sort !== "new") sp.set("sort", st.sort);
    history.replaceState(null, "", href.search(sp.toString() ? "?" + sp : ""));
  };
  q.addEventListener("input", debounce(e => { st.q = cleanQuery(e.target.value); st.shown = PAGE; paint(); }));
  $("#sort").addEventListener("change", e => { st.sort = oneOf(e.target.value, ["new", "old"], "new"); paint(); });
  pills($("#secs"), s => { st.sec = oneOf(s, SECIDS); st.shown = PAGE; paint(); });
  paint();
  if (!st.q && !st.sec && matchMedia("(max-width:900px)").matches) q.focus({ preventScroll: true });
}

function wireLesson(w, byNavigation) {
  $("#share")?.addEventListener("click", e => { navigator.clipboard?.writeText(location.href); e.currentTarget.innerHTML = ic("check", 17) + " " + tr("تم النسخ", "Copied"); });

  const lite = $(".player.lite");   // YouTube is only loaded when the visitor presses play (faster, more private)
  if (lite) lite.querySelector(".lite-play").addEventListener("click", () => {
    const id = safeYt(lite.dataset.yt); if (!id) return;
    countOnce("video", w.id);
    const f = document.createElement("iframe");
    f.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`; f.title = $(".w-title")?.textContent || "";
    f.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
    lite.classList.remove("lite"); lite.replaceChildren(f); f.focus();
  });

  const lp = $("#lp"), l = lp && byId[lp.dataset.id];
  if (!l || !l.src) return;
  $("#aud")?.remove();                                // the native player is only for visitors without JavaScript
  const mine = () => P.l === l;
  $("#lp-play").addEventListener("click", () => { if (mine()) toggle(); else load(l, true, saved(l.id)); });
  $("#lp-back").addEventListener("click", () => { if (!mine()) load(l, false, saved(l.id)); skip(-15); });
  $("#lp-fwd").addEventListener("click", () => { if (!mine()) load(l, false, saved(l.id)); skip(15); });
  $("#lp-seek").addEventListener("input", e => { if (!mine()) load(l, false); seekTo(+e.target.value); });
  lp.querySelector(".speeds").addEventListener("click", e => { const b = e.target.closest("button"); if (b) setRate(+b.dataset.v); });
  // the visitor just clicked a lesson: start it, unless something else is playing (never on a cold page load)
  if (byNavigation && !mine() && (!P.l || aud.paused)) load(l, true, saved(l.id));
  paint();
}

/* ───────── The docked player: one <audio> for the whole visit ─────────
   Lesson pages drive it; it keeps playing while the visitor browses, remembers where each lesson stopped (this browser only),
   moves on to the next lesson of the series, and shows on the lock screen (Media Session). */
const aud = $("#d-aud"), dock = $("#dock");
const P = { l: null, retried: false, rate: 1 };
/* localStorage, read once per key and kept in memory (series lists ask about hundreds of lessons at a time) */
const store = { m: new Map(),
  get(k, d) { if (this.m.has(k)) return this.m.get(k) ?? d; let v = null; try { v = JSON.parse(localStorage.getItem(k)); } catch {} this.m.set(k, v); return v ?? d; },
  set(k, v) { this.m.set(k, v); try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
addEventListener("storage", e => store.m.delete(e.key));   // another tab changed it
const tfmt = s => dur(Math.floor(s || 0)) || tr("٠:٠٠", "0:00");
const saved = id => { const t = store.get("pos", {})[id]; return typeof t === "number" && t > 0 ? t : 0; };
/* this browser's progress on a lesson: { done, p (0..1 heard) } or undefined */
function progress(id) {
  if (store.get("done", {})[id]) return { done: true, p: 1 };
  const t = saved(id), d = byId[id]?.duration || 0;
  return t ? { done: false, p: d ? t / d : 0.01 } : undefined;
}
function markDone(l) {
  const done = store.get("done", {}); if (done[l.id]) return;
  done[l.id] = 1; store.set("done", done);
}
function remember(force) {
  if (!P.l || (!force && aud.paused)) return;
  const pos = store.get("pos", {}), t = Math.floor(aud.currentTime || 0), d = fin(aud.duration) || P.l.duration || 0;
  if (d && t > d - 20) { delete pos[P.l.id]; markDone(P.l); if (counted.has(P.l.id)) countOnce("finish", P.l.id); } else if (t > 5) pos[P.l.id] = t;
  const keys = Object.keys(pos); if (keys.length > 300) keys.slice(0, keys.length - 300).forEach(k => delete pos[k]);
  store.set("pos", pos); store.set("last", P.l.id);
}
/* The queue: what plays next. «تشغيل السلسلة» sets it to the (filtered) series list; any other lesson that starts playing brings its
   whole series in listening order. One list drives the dock's next/previous buttons, the lock screen and the end of a lesson, so they
   always agree. Finished lessons are skipped when moving on. Kept in localStorage so it survives closing the browser. */
const Q = { ids: [], i: 0, label: "" };
function setQueue(list, i, label) { Q.ids = list.map(l => l.id); Q.i = i; Q.label = label; saveQueue(); paintQueue(); }
const saveQueue = () => store.set("queue", { ids: Q.ids.slice(0, 1500), i: Q.i, label: Q.label });
function follow(l) {   // keep the queue in step with the lesson now loaded
  const i = Q.ids.indexOf(l.id);
  if (i >= 0) { Q.i = i; saveQueue(); paintQueue(); return; }
  const info = seriesInfo(l.series), order = info ? listenOrder(info).filter(x => x.src) : [l];
  setQueue(order, Math.max(0, order.indexOf(l)), info ? info.s.title : "");
}
function playQueue(list, i, label) { setQueue(list, i, label); const l = list[i]; load(l, true, saved(l.id)); }
function step(d, skipDone) {   // the lesson d steps away in the queue (skipping finished ones going forward), or null
  for (let i = Q.i + d; i >= 0 && i < Q.ids.length; i += d) {
    const l = byId[Q.ids[i]];
    if (l && l.src && !(skipDone && d > 0 && progress(l.id)?.done)) return l;
  }
  return null;
}
const nextInQueue = () => step(1, true) || step(1, false);
function jump(l, pageFollows) {   // play l from where it stopped; when the visitor is on the previous lesson's page, the page follows
  if (!l) return;
  const was = P.l; load(l, true, saved(l.id));
  if (pageFollows && was && was !== l && location.pathname === href.lesson(was.id)) go(href.lesson(l.id));
}
function load(l, play = true, at = 0) {
  if (P.l !== l) {
    remember(true);
    P.l = l; P.retried = false;
    follow(l);
    const li = store.get("lastIn", {}); li[l.series] = l.id; store.set("lastIn", li);
    aud.src = safeUrl(l.src); aud.dataset.alt = l.src_alt ? safeUrl(l.src_alt) : "";
    aud.preload = "metadata"; aud.load(); aud.playbackRate = P.rate;
    if (at) aud.addEventListener("loadedmetadata", () => { aud.currentTime = at; paint(); }, { once: true });
    const s = seriesById[l.series];
    $("#d-link").href = href.lesson(l.id); $("#d-art").style.setProperty("--c", coverColor(s));
    $("#d-title").textContent = fullTitle(l); $("#d-sub").textContent = s.title; $("#d-dur").textContent = l.duration ? dur(l.duration) : "";
    $("#d-seek").max = l.duration || 0;
    try {
      if ("mediaSession" in navigator && "MediaMetadata" in window) navigator.mediaSession.metadata = new MediaMetadata({ title: fullTitle(l), artist: LANG === "en" ? NAME_EN : NAME, album: s.title });
    } catch {}
    store.set("last", l.id);
  }
  dock.hidden = false; document.body.classList.add("has-dock");
  if (play) aud.play().catch(() => {});
  paint();
}
const toggle = () => { if (aud.paused) aud.play().catch(() => {}); else aud.pause(); };
const fin = x => (isFinite(x) && x > 0 ? x : 0);   // streamed audio can report Infinity/NaN
const skip = d => { aud.currentTime = Math.max(0, Math.min((fin(aud.duration) || 1e9) - 1, (aud.currentTime || 0) + d)); paint(); };
const seekTo = t => { aud.currentTime = t; paint(); };
function setRate(v) {
  P.rate = SPEEDS.includes(v) ? v : 1; aud.playbackRate = P.rate; store.set("rate", P.rate);
  $("#d-rate").textContent = speedLabel(P.rate); paint();
}
const fill = (el, t, d) => { if (!el) return; el.max = Math.floor(d || 0); if (document.activeElement !== el) el.value = Math.floor(t || 0); el.style.setProperty("--p", (d ? Math.min(100, (t / d) * 100) : 0) + "%"); };
function paint() {
  const playing = !!P.l && !aud.paused, t = aud.currentTime || 0, d = fin(aud.duration) || P.l?.duration || 0;
  // swap the icon only when the state changes: replacing it on every timeupdate (4×/s) could remove the icon between
  // mousedown and mouseup, and the browser then drops the click (the "sometimes doesn't pause" bug)
  const btn = (b, on) => { if (!b || b.dataset.on === String(on)) return; b.dataset.on = on; b.innerHTML = ic(on ? "pause" : "play", b.id === "lp-play" ? 28 : 22); b.setAttribute("aria-label", on ? tr("إيقاف مؤقت", "Pause") : tr("تشغيل", "Play")); };
  if (P.l) { btn($("#d-play"), playing); $("#d-cur").textContent = tfmt(t); fill($("#d-seek"), t, d); }
  const lp = $("#lp"); if (!lp || !lp.querySelector(".lp-ui")) return;
  const mine = P.l && lp.dataset.id === P.l.id, l = byId[lp.dataset.id];
  btn($("#lp-play"), mine && playing);
  const lt = mine ? t : saved(lp.dataset.id), ld = mine ? d : l?.duration || 0;
  $("#lp-cur").textContent = tfmt(lt); fill($("#lp-seek"), lt, ld); if (ld) $("#lp-dur").textContent = tfmt(ld);
  lp.querySelectorAll(".speeds button").forEach(b => { const on = +b.dataset.v === P.rate; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
}
let lastSave = 0;
const heard = { id: "", s: 0, at: 0 }, counted = new Set();
function listened() {   // seconds really played (seeking does not count), per lesson; 30 s = one «play»
  if (!P.l || aud.paused) return;
  const t = aud.currentTime || 0;
  if (heard.id !== P.l.id) { heard.id = P.l.id; heard.s = 0; heard.at = t; return; }
  const d = t - heard.at; heard.at = t;
  if (d > 0 && d < 3) { heard.s += d; played(P.l.id, d); }
  if (heard.s >= 30 && !counted.has(P.l.id)) { counted.add(P.l.id); countOnce("play", P.l.id); }
}
aud.addEventListener("timeupdate", () => { paint(); listened(); if (Date.now() - lastSave > 5000) { lastSave = Date.now(); remember(); } });
["play", "pause", "loadedmetadata", "ratechange"].forEach(ev => aud.addEventListener(ev, paint));
aud.addEventListener("pause", () => { remember(true); if (document.hidden) flush(); });
aud.addEventListener("ended", () => {
  const done = P.l; if (!done) return;
  remember(true); markDone(done); if (counted.has(done.id)) countOnce("finish", done.id);
  const n = nextInQueue();
  if (!n) return paint();
  jump(n, true);   // the visitor is on the finished lesson's page: follow along
});
aud.addEventListener("error", () => {   // our copy failed: try the original; a transient failure: retry once; then say so
  if (!P.l || !aud.currentSrc && !aud.src) return;
  const t = aud.currentTime;
  if (aud.dataset.alt && aud.src !== aud.dataset.alt) { aud.src = aud.dataset.alt; aud.load(); aud.currentTime = t; aud.play().catch(() => {}); return; }
  if (!P.retried) { P.retried = true; setTimeout(() => { aud.load(); aud.currentTime = t; aud.play().catch(() => {}); }, 1500); return; }
  if (navigator.onLine !== false) countOnce("fail", P.l.id);
  $("#d-sub").textContent = tr("تعذّر تشغيل هذا التسجيل الآن", "This recording can't be played right now");
  const lp = $("#lp"); if (lp && lp.dataset.id === P.l.id && !$(".ap-err")) lp.insertAdjacentHTML("beforeend", `<p class="ap-err" role="alert">${tr("تعذّر تشغيل هذا التسجيل الآن. حاول مرة أخرى لاحقًا.", "This recording can't be played right now. Please try again later.")}</p>`);
});
$("#d-play").addEventListener("click", toggle);
$("#d-back").addEventListener("click", () => skip(-15));
$("#d-fwd").addEventListener("click", () => skip(15));
$("#d-seek").addEventListener("input", e => seekTo(+e.target.value));
$("#d-rate").addEventListener("click", () => setRate(SPEEDS[(SPEEDS.indexOf(P.rate) + 1) % SPEEDS.length]));
$("#d-x").addEventListener("click", () => { remember(true); aud.pause(); aud.removeAttribute("src"); aud.load(); P.l = null; showQueue(false); dock.hidden = true; document.body.classList.remove("has-dock"); store.set("last", ""); paint(); });
$("#d-next").addEventListener("click", () => jump(nextInQueue(), true));
$("#d-prev").addEventListener("click", () => { if ((aud.currentTime || 0) > 10) return seekTo(0); jump(step(-1, false), true); });
/* the queue panel: the list around the lesson playing; a tap plays that lesson */
const qp = $("#qp"), qpl = $("#qp-l");
function paintQueue() {
  $("#d-next").disabled = !step(1, false); $("#d-prev").disabled = !P.l;
  if (qp.hidden) return;
  $("#qp-sub").textContent = Q.label ? ` — ${Q.label}` : "";
  const from = Math.max(0, Q.i - 30), to = Math.min(Q.ids.length, Q.i + 120);
  qpl.innerHTML = Q.ids.slice(from, to).map((id, k) => {
    const l = byId[id]; if (!l) return "";
    const i = from + k, pg = progress(id), now = i === Q.i;
    return `<li><button type="button" data-i="${i}"${now ? ' aria-current="true" class="now"' : ""}><span class="qn">${now ? ic("headphones", 16) : pg?.done ? ic("circle-check", 16) : fmtNum(i + 1)}</span><span class="qt">${esc(fullTitle(l))}</span>${l.duration ? `<span class="qd">${tfmt(l.duration)}</span>` : ""}</button></li>`;
  }).join("");
  qpl.querySelector(".now")?.scrollIntoView({ block: "center" });
}
function showQueue(open) {
  qp.hidden = !open; $("#d-q").setAttribute("aria-expanded", open);
  if (open) { paintQueue(); (qpl.querySelector(".now") || $("#qp-x")).focus({ preventScroll: true }); }
}
$("#d-q").addEventListener("click", () => showQueue(qp.hidden));
$("#qp-x").addEventListener("click", () => { showQueue(false); $("#d-q").focus(); });
qpl.addEventListener("click", e => { const b = e.target.closest("button[data-i]"); if (!b) return; Q.i = +b.dataset.i; const l = byId[Q.ids[Q.i]]; if (l) jump(l, true); });
addEventListener("keydown", e => { if (e.key === "Escape" && !qp.hidden) { showQueue(false); $("#d-q").focus(); } });
try {
  const ms = navigator.mediaSession;
  if (ms) {
    ms.setActionHandler("play", () => aud.play());
    ms.setActionHandler("pause", () => aud.pause());
    ms.setActionHandler("seekbackward", () => skip(-15));
    ms.setActionHandler("seekforward", () => skip(15));
    ms.setActionHandler("nexttrack", () => jump(nextInQueue(), true));
    ms.setActionHandler("previoustrack", () => jump(step(-1, false), true));
  }
} catch {}
addEventListener("pagehide", () => remember(true));
function restore() {   // the last lesson listened to comes back in the dock, paused where it stopped
  P.rate = SPEEDS.includes(store.get("rate", 1)) ? store.get("rate", 1) : 1; $("#d-rate").textContent = speedLabel(P.rate);
  const q = store.get("queue", null);
  if (q && Array.isArray(q.ids)) { Q.ids = q.ids.filter(id => typeof id === "string" && byId[id]); Q.i = Math.max(0, Q.ids.indexOf(q.ids[q.i])); Q.label = typeof q.label === "string" ? q.label.slice(0, 200) : ""; }
  const l = byId[store.get("last", "")];
  if (l && l.src && !P.l) load(l, false, saved(l.id));
}

/* ───────── Chrome: drawer, theme (wired once) ───────── */
const drawer = $("#drawer"), scrim = $("#scrim"), burger = $("#burger"), pageParts = () => document.querySelectorAll("#app, .top, .foot, .bottom, .dock");
function setDrawer(open) {
  if (open === drawer.classList.contains("open")) return;
  drawer.classList.toggle("open", open); drawer.setAttribute("aria-hidden", !open); scrim.hidden = !open;
  burger.setAttribute("aria-expanded", open); document.body.classList.toggle("lock", open);
  if (open) {
    // The drawer is mid-transition (visibility) for a moment, so focus() can fail: retry for a few frames, THEN make the rest of the
    // page inert so keyboard and screen readers stay inside the menu (inert before focusing breaks focus in Chromium).
    const focusIn = tries => {
      if (!drawer.classList.contains("open")) return;
      const x = $("#drawer-x"); x.focus();
      if (document.activeElement === x || tries <= 0) pageParts().forEach(e => { e.inert = true; });
      else requestAnimationFrame(() => focusIn(tries - 1));
    };
    requestAnimationFrame(() => focusIn(12));
  } else { pageParts().forEach(e => { e.inert = false; }); burger.focus(); }
}
burger.addEventListener("click", () => setDrawer(!drawer.classList.contains("open")));
scrim.addEventListener("click", () => setDrawer(false));
$("#drawer-x").addEventListener("click", () => setDrawer(false));
$("#bn-more")?.addEventListener("click", e => { e.preventDefault(); setDrawer(true); });
addEventListener("keydown", e => {
  if (!drawer.classList.contains("open")) return;
  if (e.key === "Escape") return setDrawer(false);
  if (e.key !== "Tab") return;                               // focus trap
  const f = [...drawer.querySelectorAll("a[href],button")].filter(x => !x.disabled && x.offsetParent !== null);
  if (!f.length) return;
  const first = f[0], last = f[f.length - 1];
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
});

const root = document.documentElement, themeBtn = $("#theme");
const isDark = () => root.dataset.theme ? root.dataset.theme === "dark" : matchMedia("(prefers-color-scheme:dark)").matches;
const paintTheme = () => { themeBtn.innerHTML = ic(isDark() ? "sun" : "moon", 20); themeBtn.setAttribute("aria-label", isDark() ? tr("التبديل إلى الوضع النهاري", "Switch to light mode") : tr("التبديل إلى الوضع الليلي", "Switch to dark mode")); };
themeBtn.addEventListener("click", () => { root.dataset.theme = isDark() ? "light" : "dark"; try { localStorage.setItem("theme", root.dataset.theme); } catch {} paintTheme(); });
paintTheme();

/* ───────── Boot ───────── */
const getJSON = u => fetch(u).then(r => r.ok ? r.json() : null).catch(() => null);
const hasBio = !!document.querySelector('a[href="/about/"], a[href="/en/about/"]');   // the build links /about/ only when data/bio.json exists: no 404 request while the bio is dormant
Promise.all([getJSON("/catalogue.json"), getJSON("/data/library.json"), hasBio ? getJSON("/data/bio.json") : null, getJSON("/data/announcements.json")]).then(([cat, lib, bio, ann]) => {
  if (!cat) throw new Error("no catalogue");
  init(cat, lib || {}, bio);
  setAnnouncements(ann);
  const legacy = () => { if (location.hash.startsWith("#/")) { history.replaceState(null, "", hashToPath(location.hash)); return true; } return false; };   // old shared links (#/watch/ID …)
  legacy();
  startCounting(todayRiyadh(), LANG, isOff => { const m = document.createElement("p"); m.className = "count-note"; m.setAttribute("role", "status");
    m.textContent = isOff ? tr("لن تُحسب زياراتك من هذا الجهاز في الإحصاءات.", "Visits from this device are no longer counted.") : tr("عادت زياراتك من هذا الجهاز إلى الإحصاءات.", "Visits from this device are counted again."); app.before(m); });
  addEventListener("hashchange", () => { if (legacy()) route(false); });
  restore();
  route(true);
}).catch(() => { /* the pre-rendered page stays as it is; only search/filters/players need the data */ });
