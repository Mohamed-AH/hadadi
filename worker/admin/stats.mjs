/* «الإحصاءات» (/admin/stats, analytics.view): what the anonymous counters (worker/stats.js) say: listens and downloads (D1 stats_daily),
   and since migration 0004 visits, page opens, finished lessons, hours, videos, translations, searches, sources, missing pages and
   failed audio (stats_counts). Totals against the period before, one bar per day (or week, or month); /admin/stats.csv is for Excel. Days are Makkah days, as the counters write them. The CSP allows no inline style, so bars are SVG. */
import { esc, layout, num, hijriOf } from "./html.mjs";
import { library } from "./pages.mjs";
import { DAY_CAP } from "../stats.js";
import { norm } from "../../site/js/core.js";

const PUBLIC = "https://h-haddadi.com", DAY = 864e5, TOP = 20;
const RANGES = [["7", "آخر ٧ أيام"], ["30", "آخر ٣٠ يومًا"], ["90", "آخر ٩٠ يومًا"], ["all", "منذ البداية"]];
const region = (label, html) => `<div class="scroll" tabindex="0" role="region" aria-label="${label}">${html}</div>`;
const all = (db, sql, ...a) => db.prepare(sql).bind(...a).all().then(r => r.results);
const RIYADH = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Riyadh", year: "numeric", month: "2-digit", day: "2-digit" });
const shift = (day, n) => new Date(Date.parse(day + "T00:00:00Z") + n * DAY).toISOString().slice(0, 10);
const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);
const HD = new Intl.DateTimeFormat("ar-SA-u-ca-islamic-umalqura-nu-arab", { day: "numeric", month: "long", timeZone: "UTC" });
const HM = new Intl.DateTimeFormat("ar-SA-u-ca-islamic-umalqura-nu-arab", { month: "long", year: "numeric", timeZone: "UTC" });
const hd = day => HD.format(new Date(day + "T12:00:00Z")), hm = day => HM.format(new Date(day + "T12:00:00Z"));

const isVideo = l => !l.src && !!(l.yt || l.kind === "video");
/* the first day of the last n days, today included */
export const sinceDay = (n, now = new Date()) => shift(RIYADH.format(now), 1 - n);

const SUMS = "SUM(CASE WHEN event='play' THEN n ELSE 0 END) p, SUM(CASE WHEN event='download' THEN n ELSE 0 END) d";

export async function readStats(env, params, now = new Date()) {
  const range = RANGES.some(([k]) => k === params.get("range")) ? params.get("range") : "30";
  const sort = ["d", "o", "f"].includes(params.get("sort")) ? params.get("sort") : "p", today = RIYADH.format(now);
  /* stats_counts is missing until migration 0004 is run: then the page is listens and downloads only */
  const firstCount = await env.DB.prepare("SELECT MIN(day) day FROM stats_counts").first().then(r => r?.day || null, () => null);
  const first = [(await env.DB.prepare("SELECT MIN(day) day FROM stats_daily").first())?.day, firstCount].filter(Boolean).sort()[0] || today;
  const from = range === "all" ? first : sinceDay(+range, now);
  const before = range === "all" ? null : shift(from, -range);
  const more = (sql, ...a) => firstCount ? all(env.DB, sql, ...a) : [];
  const [lib, lessons, days, counts, visits, was, capped] = await Promise.all([library(env),
    all(env.DB, `SELECT lesson_id id, ${SUMS} FROM stats_daily WHERE day >= ? GROUP BY lesson_id`, from),
    all(env.DB, `SELECT day, ${SUMS} FROM stats_daily WHERE day >= ? GROUP BY day`, before || from),
    more("SELECT kind, key, SUM(n) n FROM stats_counts WHERE day >= ? AND kind != 'used' GROUP BY kind, key", from),
    more("SELECT day, SUM(n) v FROM stats_counts WHERE day >= ? AND kind = 'visit' GROUP BY day", from),
    more("SELECT kind, SUM(n) n FROM stats_counts WHERE day >= ? AND day < ? AND kind IN ('visit','sec') GROUP BY kind", before || from, from),
    more("SELECT day FROM stats_counts WHERE day >= ? AND kind = 'used' AND n >= ? ORDER BY day", from, DAY_CAP)]);
  const kinds = {}; for (const r of counts) (kinds[r.kind] ||= new Map()).set(r.key, r.n);
  const of = (kind, key) => kinds[kind]?.get(key) || 0, total = kind => [...(kinds[kind]?.values() || [])].reduce((a, b) => a + b, 0);
  const sum = rows => rows.reduce((t, r) => ({ p: t.p + r.p, d: t.d + r.d }), { p: 0, d: 0 });
  const byId = new Map(lib.lessons.map(l => [l.id, l])), sById = new Map(lib.series.map(s => [s.id, s]));
  const seen = new Map(lessons.map(r => [r.id, r]));
  for (const [id] of kinds.open || []) if (!seen.has(id) && byId.get(id) && !isVideo(byId.get(id))) seen.set(id, { id, p: 0, d: 0 });   // opened, never played
  for (const k of ["finish", "sec", "fail"]) for (const [id] of kinds[k] || []) if (!seen.has(id)) seen.set(id, { id, p: 0, d: 0 });
  const rows = [...seen.values()].map(r => ({ ...r, o: of("open", r.id), f: of("finish", r.id), sec: of("sec", r.id), x: of("fail", r.id) })).map(r => { const l = byId.get(r.id); return { ...r, title: l?.title || "", series: l?.series || "", seriesTitle: sById.get(l?.series)?.title || "" }; })
    .sort((a, b) => b[sort] - a[sort] || b.p + b.d - a.p - a.d || b.o - a.o || a.id.localeCompare(b.id));
  /* a comparison is honest only when the whole period before was counted */
  const prev = before && first <= before ? sum(days.filter(r => r.day < from)) : null;
  const wasOf = k => before && firstCount && firstCount <= before ? was.find(r => r.kind === k)?.n || 0 : null;
  const byDay = new Map(days.filter(r => r.day >= from).map(r => [r.day, r]));
  for (const r of visits) byDay.set(r.day, { day: r.day, p: 0, d: 0, ...byDay.get(r.day), v: r.v });
  return { range, sort, today, first, from, lib, byId, rows, days: [...byDay.values()], total: sum(lessons), prev,
    firstCount, capped: capped.map(r => r.day), kinds, of, sumOf: total, prevVisits: wasOf("visit"), prevSec: wasOf("sec") };
}

/* one bar per day up to two months, then per 7 days, then per Hijri month */
export function buckets(days, from, today) {
  const n = daysBetween(from, today) + 1, by = new Map(days.map(r => [r.day, r])), out = [];
  const unit = n <= 62 ? "day" : n <= 371 ? "week" : "month";
  for (let i = 0; i < n; i++) {
    const day = shift(from, i), r = by.get(day), key = unit === "day" ? day : unit === "week" ? Math.floor(i / 7) : hm(day);
    let b = out[out.length - 1];
    if (!b || b.key !== key) out.push(b = { key, from: day, to: day, p: 0, d: 0, v: 0 });
    b.to = day; if (r) { b.p += r.p; b.d += r.d; b.v += r.v || 0; }
  }
  for (const b of out) b.label = unit === "month" ? b.key : b.from === b.to ? hd(b.from) : `${hd(b.from)} – ${hd(b.to)}`;
  return { unit, list: out };
}

const UNIT = { day: "يوم", week: "أسبوع", month: "شهر" };
function chart({ unit, list }, f, label) {
  const W = 1000, H = 170, max = Math.max(1, ...list.map(b => b[f])), step = W / list.length, w = Math.min(Math.max(step - Math.min(6, step * .25), 2), 60);
  const top = list.reduce((m, b, i) => b[f] > list[m][f] ? i : m, 0), every = Math.ceil(list.length / 6);
  const bars = list.map((b, i) => {   // right to left: the oldest on the right
    const h = b[f] ? Math.max(b[f] / max * H, 3) : 0, mid = W - (i + .5) * step, r = Math.min(4, w / 2, h), x = mid - w / 2;
    return `<g><title>${esc(b.label)}: ${label} ${num(b[f])}</title><rect class="hit" x="${(mid - step / 2).toFixed(1)}" y="0" width="${step.toFixed(1)}" height="${H}"/>${
      h ? `<path class="bar" d="M${x.toFixed(1)} ${H}v${(r - h).toFixed(1)}q0 ${-r} ${r} ${-r}h${(w - 2 * r).toFixed(1)}q${r} 0 ${r} ${r}V${H}z"/>` : ""}</g>`;
  }).join("");
  const edge = x => Math.min(Math.max(x, 60), W - 60).toFixed(1);
  const marks = list.map((b, i) => i % every ? "" : `<text x="${edge(W - (i + .5) * step)}" y="${H + 24}">${esc(unit === "month" ? b.key : hd(b.from))}</text>`).join("");
  const peak = list[top][f] ? `<text class="v" x="${edge(W - (top + .5) * step)}" y="${(H - list[top][f] / max * H - 7).toFixed(1)}">${num(list[top][f])}</text>` : "";
  return `<div class="scroll box" tabindex="0" role="region" aria-label="رسم: ${label}"><svg class="chart" viewBox="0 -26 ${W} ${H + 62}" role="img" aria-label="${label} في كل ${UNIT[unit]}، والأرقام في الجدول"><path class="axis" d="M0 ${H}H${W}"/>${bars}${marks}${peak}</svg></div>`;
}
const daysTable = ({ unit, list }, visits) => `<details><summary>الأرقام في جدول</summary>${region("الأرقام", `<table><thead><tr><th>${UNIT[unit] === "يوم" ? "اليوم" : "المدة"}</th>${visits ? "<th>زيارة</th>" : ""}<th>استماع</th><th>تحميل</th></tr></thead><tbody>${
    list.slice().reverse().map(b => `<tr><td>${esc(b.label)}</td>${visits ? `<td>${num(b.v)}</td>` : ""}<td>${num(b.p)}</td><td>${num(b.d)}</td></tr>`).join("")}</tbody></table>`)}</details>`;
const hbar = (n, max) => `<svg class="hbar" aria-hidden="true"><rect x="${(100 - n / max * 100).toFixed(1)}%" width="${(n / max * 100).toFixed(1)}%" height="100%" rx="3"/></svg>`;

function change(now, was) {
  if (!was) return "";
  const p = Math.round((now - was) / was * 100);
  return `<small>${p ? `${p > 0 ? "أكثر" : "أقل"} بنسبة ${num(Math.abs(p))}٪ من المدة السابقة` : "مثل المدة السابقة"}</small>`;
}

export async function statsPage(env, user, params, now) {
  const s = await readStats(env, params, now), q = (range, sort) => `/admin/stats?range=${range}${sort !== "p" ? "&amp;sort=" + sort : ""}`;
  const filters = `<nav class="filters" aria-label="المدة">${RANGES.map(([k, t]) => `<a href="${q(k, s.sort)}"${k === s.range ? ' aria-current="true"' : ""}>${t}</a>`).join("")}</nav>`;
  const show = body => layout({ title: "الإحصاءات", user, path: "/stats", body: filters + body });
  if (!s.rows.length && !Object.keys(s.kinds).length) return show(`<p class="muted">لا توجد أرقام في هذه المدة.</p>`);
  const plus = !!s.firstCount, visits = s.sumOf("visit"), hours = Math.round(s.sumOf("sec") / 360) / 10;
  const heard = s.rows.filter(r => r.p).length;
  const cards = [...(plus ? [[visits, "زيارة", change(visits, s.prevVisits) || `<small>منها ${num(s.of("visit", "new"))} لزائر جديد</small>`], [hours, "ساعة استماع", change(s.sumOf("sec"), s.prevSec)]] : []), [s.total.p, "استماع", change(s.total.p, s.prev?.p)], [s.total.d, "تحميل", change(s.total.d, s.prev?.d)], [heard, "عدد الدروس التي استُمع إليها", `<small>من ${num(s.lib.lessons.filter(l => l.src).length)} بصوت على الموقع</small>`]]
    .map(([n, l, c]) => `<div class="card"><b>${num(n)}</b><span>${l}</span>${c}</div>`).join("");
  const b = buckets(s.days, s.from, s.today);

  const top = s.rows.filter(r => r[s.sort]).slice(0, TOP), max = Math.max(1, ...top.map(r => r[s.sort]));
  const SORTED = { p: "أكثر الدروس استماعًا", d: "أكثر الدروس تحميلًا", o: "أكثر الدروس زيارة", f: "أكثر الدروس إكمالًا" }, cols = plus ? [["o", "فُتحت"], ["p", "استماع"], ["f", "أُكملت"], ["d", "تحميل"]] : [["p", "استماع"], ["d", "تحميل"]];
  const head = (k, t) => `<th${k === s.sort ? ' aria-sort="descending"' : ""}>${k === s.sort ? t : `<a href="${q(s.range, k)}">${t}</a>`}</th>`;
  const name = r => r.title ? `<a href="${PUBLIC}/lesson/${encodeURIComponent(r.id)}/">${esc(r.title)}</a><br><a class="sub" href="/admin/series/${encodeURIComponent(r.series)}">${esc(r.seriesTitle)}</a>`
    : `<span class="ltr">${esc(r.id)}</span><br><small class="muted">لم يعد في الموقع</small>`;
  const lessons = region("أكثر الدروس", `<table class="stats"><thead><tr><th>الدرس</th>${cols.map(c => head(...c)).join("")}<th><span class="sr">المقارنة</span></th></tr></thead><tbody>${
    top.map(r => `<tr><td>${name(r)}</td>${cols.map(([k]) => `<td>${num(r[k])}</td>`).join("")}<td>${hbar(r[s.sort], max)}</td></tr>`).join("")}</tbody></table>`);

  const by = new Map(s.lib.series.map(x => [x.id, { id: x.id, title: x.title, o: 0, p: 0, f: 0, d: 0, heard: 0, n: 0 }]));
  for (const l of s.lib.lessons) if (l.src && by.has(l.series)) by.get(l.series).n++;
  for (const r of s.rows) { const x = by.get(r.series); if (x) { x.o += r.o; x.p += r.p; x.f += r.f; x.d += r.d; if (r.p) x.heard++; } }
  const list = [...by.values()].filter(x => x.n || x.p || x.d || x.o).sort((a, c) => c[s.sort] - a[s.sort] || c.p + c.d - a.p - a.d), smax = Math.max(1, ...list.map(x => x[s.sort]));
  const series = region("السلاسل", `<table class="stats"><thead><tr><th>السلسلة</th>${cols.map(c => head(...c)).join("")}<th>دروس استُمع إليها</th><th><span class="sr">المقارنة</span></th></tr></thead><tbody>${
    list.map(x => `<tr><td><a href="/admin/series/${encodeURIComponent(x.id)}">${esc(x.title)}</a></td>${cols.map(([k]) => `<td>${num(x[k])}</td>`).join("")}<td>${num(x.heard)} من ${num(x.n)}</td><td>${hbar(x[s.sort], smax)}</td></tr>`).join("")}</tbody></table>`);

  return show(`${s.capped.length ? `<p class="flash err">توقف العدّ قبل نهاية اليوم لكثرة الزيارات في: ${s.capped.map(hd).map(esc).join("، ")}. أرقام هذه الأيام أقل من الواقع.</p>` : ""}<div class="cards">${cards}</div>
${plus ? `<h2>الزيارات في كل ${UNIT[b.unit]}</h2>${chart(b, "v", "زيارة")}` : ""}
<h2>الاستماع في كل ${UNIT[b.unit]}</h2>${chart(b, "p", "استماع")}${daysTable(b, plus)}
<h2>${SORTED[s.sort]}</h2>${lessons}
<h2>السلاسل</h2>${series}
${plus ? details(s) : `<p class="flash err">العدّادات الجديدة (الزيارات والبحث والمرئيات وغيرها) تنتظر تشغيل ملف قاعدة البيانات 0004_counts.sql في Cloudflare.</p>`}
<p><a class="btnlink" href="/admin/stats.csv?range=${s.range}" download>تنزيل كل الدروس في ملف Excel (CSV)</a></p>
<p class="muted">يُحسب الاستماع بعد ٣٠ ثانية من التشغيل الفعلي. بدأ العدّ في ${esc(hijriOf("", s.first))}، ولا يُحفظ شيء عن هوية الزائر.${plus ? ` الزيارات وسائر الأرقام الجديدة منذ ${esc(hijriOf("", s.firstCount))}. تُحسب الزيارة مرة واحدة في اليوم لكل متصفح، و«أُكملت» لمن استمع إلى آخر الدرس، وتُحذف كلمات البحث بعد ٩٠ يومًا.` : ""}</p>
${plus ? `<p class="muted">لا تريد أن تُحسب زياراتك؟ <a href="${PUBLIC}/?count=off" target="_blank" rel="noopener">لا تحسب هذا الجهاز</a> · <a href="${PUBLIC}/?count=on" target="_blank" rel="noopener">احسبه</a></p>` : ""}`);
}

const SRC = { direct: "رابط مباشر أو تطبيق", search: "محرك بحث", telegram: "تيليجرام", whatsapp: "واتساب", youtube: "يوتيوب", x: "إكس", facebook: "فيسبوك وإنستغرام", other: "مواقع أخرى" };
const DEV = { phone: "جوال أو جهاز لوحي", computer: "حاسوب" }, LANGS = { ar: "العربية", en: "الإنجليزية" };
const PAGES = { "/": "الرئيسية", "/search/": "البحث", "/schedule/": "جدول الدروس", "/contact/": "تواصل معنا", "/library/": "المكتبة", "/announcements/": "إعلانات الدروس", "/sermons/": "الخطب المترجمة", "/about/": "عن الشيخ", "/books/": "الكتب", "/tazkiyat/": "التزكيات والوصايا" };
const country = c => { try { return new Intl.DisplayNames(["ar"], { type: "region" }).of(c) || c; } catch { return c; } };
/* the same word typed two ways («الإمام», «الامام») is one row, under its most used spelling */
function words(map) {
  const by = new Map();
  for (const [w, n] of map || []) { const k = norm(w), g = by.get(k) || by.set(k, { w, top: 0, n: 0 }).get(k); g.n += n; if (n > g.top) { g.top = n; g.w = w; } }
  return [...by.values()].map(g => [g.w, g.n]);
}
/* everything stats_counts adds under the lessons: small lists, two side by side on a wide screen */
function details(s) {
  const list = (title, rows, note = "", n = 12) => { rows = rows.filter(r => r[1]).sort((a, b) => b[1] - a[1]).slice(0, n); const max = rows[0]?.[1];
    return `<section><h2>${title}</h2>${rows.length ? region(title, `<table class="stats"><tbody>${rows.map(([t, v, html]) => `<tr><td>${html || esc(t)}</td><td>${num(v)}</td><td>${hbar(v, max)}</td></tr>`).join("")}</tbody></table>`) : `<p class="muted">لا شيء في هذه المدة.</p>`}${note ? `<p class="muted">${note}</p>` : ""}</section>`; };
  const map = (kind, f) => [...(s.kinds[kind] || [])].map(([k, n]) => [f(k), n]);
  const link = (path, t) => `<a href="${PUBLIC}${esc(path)}">${esc(t)}</a>`, lesson = id => { const l = s.byId.get(id); return l ? link(`/lesson/${encodeURIComponent(id)}/`, l.title) : `<span class="ltr">${esc(id)}</span>`; };
  const sTitle = new Map(s.lib.series.map(x => [x.id, x.title])), tTitle = new Map((s.lib.translations || []).map(t => [t.slug, t.title]));
  const pages = [...(s.kinds.page || [])], tr = new Map();
  for (const [p, n] of pages) { const m = /^\/sermons\/([\w-]+)\/$/.exec(p); if (m) tr.set(m[1], { o: n, pdf: 0 }); }
  for (const [k, n] of s.kinds.pdf || []) tr.set(k, { o: 0, ...tr.get(k), pdf: n });
  const trRows = [...tr].sort((a, b) => b[1].o + b[1].pdf - a[1].o - a[1].pdf);
  const pageName = p => PAGES[p] || sTitle.get(/^\/series\/([\w-]+)\/$/.exec(p)?.[1]) || p;
  return `<div class="two">
${list("من أين جاؤوا", map("src", k => SRC[k] || k), "تخفي بعض التطبيقات المصدر فتظهر الزيارة «رابط مباشر». أضف <bdi dir=\"ltr\">?from=telegram</bdi> أو <bdi dir=\"ltr\">?from=whatsapp</bdi> إلى آخر الرابط الذي تنشره لتُحسب بدقة.")}
${list("الدول", map("cc", country))}
${list("كلمات بحثوا عنها", words(s.kinds.search))}
${list("بحثوا ولم يجدوا", words(s.kinds.nores))}
${list("المرئيات", [...(s.kinds.video || [])].map(([k, n]) => [k, n, lesson(k)]), "عدد مرات الضغط على زر التشغيل.")}
${list("صفحات أخرى", pages.filter(([p]) => !/^\/sermons\/./.test(p)).map(([p, n]) => [p, n, link(p, pageName(p))]))}
${list("الأجهزة", map("dev", k => DEV[k] || k))}
${list("لغة الموقع", map("lang", k => LANGS[k] || k))}
${list("روابط لا تعمل", [...(s.kinds.nf || [])].map(([k, n]) => [k, n, `<span class="ltr">${esc(k)}</span>`]), "صفحات فتحها الزوار وهي غير موجودة.")}
${list("صوتيات لم تعمل", [...(s.kinds.fail || [])].map(([k, n]) => [k, n, lesson(k)]))}
</div>
<h2>الخطب المترجمة</h2>${trRows.length ? region("الخطب المترجمة", `<table><thead><tr><th>الترجمة</th><th>فُتحت</th><th>تحميل PDF</th></tr></thead><tbody>${
    trRows.map(([k, v]) => `<tr><td><a href="${PUBLIC}/en/sermons/${esc(k)}/" lang="en" dir="ltr">${esc(tTitle.get(k) || k)}</a></td><td>${num(v.o)}</td><td>${num(v.pdf)}</td></tr>`).join("")}</tbody></table>`) : `<p class="muted">لا شيء في هذه المدة.</p>`}`;
}

/* quoted cells; a leading = + - @ would run as a formula in Excel, so it gets an apostrophe */
const cell = v => { v = String(v ?? ""); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return `"${v.replace(/"/g, '""')}"`; };
export async function statsCsv(env, params, now) {
  const s = await readStats(env, params, now);
  const lines = [["الدرس", "السلسلة", "فُتحت الصفحة", "استماع", "أُكملت", "دقائق الاستماع", "تحميل", "تعذّر التشغيل", "الرابط"].map(cell).join(","),
    ...s.rows.map(r => [cell(r.title || r.id), cell(r.seriesTitle), r.o, r.p, r.f, Math.round(r.sec / 60), r.d, r.x, cell(r.title ? `${PUBLIC}/lesson/${r.id}/` : "")].join(","))];
  return new Response("\ufeff" + lines.join("\r\n") + "\r\n", { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="hadadi-stats-${s.from}-${s.today}.csv"` } });
}
