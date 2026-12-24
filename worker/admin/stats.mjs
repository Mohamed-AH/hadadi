/* «الإحصاءات» (/admin/stats, analytics.view): what the anonymous counters (worker/stats.js, D1 stats_daily) say about listening and
   downloads: totals against the period before, one bar per day (or week, or month), the top lessons and the series; /admin/stats.csv
   is the same data for Excel. Days are Makkah days, as the counters write them. The CSP allows no inline style, so bars are SVG. */
import { esc, layout, num, hijriOf } from "./html.mjs";
import { library } from "./pages.mjs";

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

/* the first day of the last n days, today included */
export const sinceDay = (n, now = new Date()) => shift(RIYADH.format(now), 1 - n);

const SUMS = "SUM(CASE WHEN event='play' THEN n ELSE 0 END) p, SUM(CASE WHEN event='download' THEN n ELSE 0 END) d";

export async function readStats(env, params, now = new Date()) {
  const range = RANGES.some(([k]) => k === params.get("range")) ? params.get("range") : "30";
  const sort = params.get("sort") === "d" ? "d" : "p", today = RIYADH.format(now);
  const first = (await env.DB.prepare("SELECT MIN(day) day FROM stats_daily").first())?.day || today;
  const from = range === "all" ? first : sinceDay(+range, now);
  const before = range === "all" ? null : shift(from, -range);
  const [lib, lessons, days] = await Promise.all([library(env),
    all(env.DB, `SELECT lesson_id id, ${SUMS} FROM stats_daily WHERE day >= ? GROUP BY lesson_id`, from),
    all(env.DB, `SELECT day, ${SUMS} FROM stats_daily WHERE day >= ? GROUP BY day`, before || from)]);
  const sum = rows => rows.reduce((t, r) => ({ p: t.p + r.p, d: t.d + r.d }), { p: 0, d: 0 });
  const byId = new Map(lib.lessons.map(l => [l.id, l])), sById = new Map(lib.series.map(s => [s.id, s]));
  const rows = lessons.map(r => { const l = byId.get(r.id); return { ...r, title: l?.title || "", series: l?.series || "", seriesTitle: sById.get(l?.series)?.title || "" }; })
    .sort((a, b) => b[sort] - a[sort] || b.p + b.d - a.p - a.d || a.id.localeCompare(b.id));
  /* a comparison is honest only when the whole period before was counted */
  const prev = before && first <= before ? sum(days.filter(r => r.day < from)) : null;
  return { range, sort, today, first, from, lib, rows, days: days.filter(r => r.day >= from), total: sum(lessons), prev };
}

/* one bar per day up to two months, then per 7 days, then per Hijri month */
export function buckets(days, from, today) {
  const n = daysBetween(from, today) + 1, by = new Map(days.map(r => [r.day, r])), out = [];
  const unit = n <= 62 ? "day" : n <= 371 ? "week" : "month";
  for (let i = 0; i < n; i++) {
    const day = shift(from, i), r = by.get(day), key = unit === "day" ? day : unit === "week" ? Math.floor(i / 7) : hm(day);
    let b = out[out.length - 1];
    if (!b || b.key !== key) out.push(b = { key, from: day, to: day, p: 0, d: 0 });
    b.to = day; if (r) { b.p += r.p; b.d += r.d; }
  }
  for (const b of out) b.label = unit === "month" ? b.key : b.from === b.to ? hd(b.from) : `${hd(b.from)} – ${hd(b.to)}`;
  return { unit, list: out };
}

const UNIT = { day: "يوم", week: "أسبوع", month: "شهر" };
function chart({ unit, list }) {
  const W = 1000, H = 170, max = Math.max(1, ...list.map(b => b.p)), step = W / list.length, w = Math.min(Math.max(step - Math.min(6, step * .25), 2), 60);
  const top = list.reduce((m, b, i) => b.p > list[m].p ? i : m, 0), every = Math.ceil(list.length / 6);
  const bars = list.map((b, i) => {   // right to left: the oldest on the right
    const h = b.p ? Math.max(b.p / max * H, 3) : 0, mid = W - (i + .5) * step, r = Math.min(4, w / 2, h), x = mid - w / 2;
    return `<g><title>${esc(b.label)}: استماع ${num(b.p)}، تحميل ${num(b.d)}</title><rect class="hit" x="${(mid - step / 2).toFixed(1)}" y="0" width="${step.toFixed(1)}" height="${H}"/>${
      h ? `<path class="bar" d="M${x.toFixed(1)} ${H}v${(r - h).toFixed(1)}q0 ${-r} ${r} ${-r}h${(w - 2 * r).toFixed(1)}q${r} 0 ${r} ${r}V${H}z"/>` : ""}</g>`;
  }).join("");
  const edge = x => Math.min(Math.max(x, 60), W - 60).toFixed(1);
  const marks = list.map((b, i) => i % every ? "" : `<text x="${edge(W - (i + .5) * step)}" y="${H + 24}">${esc(unit === "month" ? b.key : hd(b.from))}</text>`).join("");
  const peak = list[top].p ? `<text class="v" x="${edge(W - (top + .5) * step)}" y="${(H - list[top].p / max * H - 7).toFixed(1)}">${num(list[top].p)}</text>` : "";
  return `<div class="scroll box" tabindex="0" role="region" aria-label="رسم الاستماع"><svg class="chart" viewBox="0 -26 ${W} ${H + 62}" role="img" aria-label="عدد مرات الاستماع في كل ${UNIT[unit]}، والأرقام في الجدول التالي"><path class="axis" d="M0 ${H}H${W}"/>${bars}${marks}${peak}</svg></div>
<details><summary>الأرقام في جدول</summary>${region("الأرقام", `<table><thead><tr><th>${UNIT[unit] === "يوم" ? "اليوم" : "المدة"}</th><th>استماع</th><th>تحميل</th></tr></thead><tbody>${
    list.slice().reverse().map(b => `<tr><td>${esc(b.label)}</td><td>${num(b.p)}</td><td>${num(b.d)}</td></tr>`).join("")}</tbody></table>`)}</details>`;
}
const hbar = (n, max) => `<svg class="hbar" aria-hidden="true"><rect x="${(100 - n / max * 100).toFixed(1)}%" width="${(n / max * 100).toFixed(1)}%" height="100%" rx="3"/></svg>`;

function change(now, was) {
  if (!was) return "";
  const p = Math.round((now - was) / was * 100);
  return `<small>${p ? `${p > 0 ? "أكثر" : "أقل"} بنسبة ${num(Math.abs(p))}٪ من المدة السابقة` : "مثل المدة السابقة"}</small>`;
}

export async function statsPage(env, user, params, now) {
  const s = await readStats(env, params, now), q = (range, sort) => `/admin/stats?range=${range}${sort === "d" ? "&amp;sort=d" : ""}`;
  const filters = `<nav class="filters" aria-label="المدة">${RANGES.map(([k, t]) => `<a href="${q(k, s.sort)}"${k === s.range ? ' aria-current="true"' : ""}>${t}</a>`).join("")}</nav>`;
  const show = body => layout({ title: "الإحصاءات", user, path: "/stats", body: filters + body });
  if (!s.rows.length) return show(`<p class="muted">لا توجد أرقام في هذه المدة.</p>`);
  const heard = s.rows.filter(r => r.p).length;
  const cards = [[s.total.p, "استماع", change(s.total.p, s.prev?.p)], [s.total.d, "تحميل", change(s.total.d, s.prev?.d)], [heard, "عدد الدروس التي استُمع إليها", `<small>من ${num(s.lib.lessons.filter(l => l.src).length)} بصوت على الموقع</small>`]]
    .map(([n, l, c]) => `<div class="card"><b>${num(n)}</b><span>${l}</span>${c}</div>`).join("");
  const b = buckets(s.days, s.from, s.today);

  const top = s.rows.filter(r => r[s.sort]).slice(0, TOP), max = Math.max(1, ...top.map(r => r[s.sort]));
  const head = (k, t) => `<th${k === s.sort ? ' aria-sort="descending"' : ""}>${k === s.sort ? t : `<a href="${q(s.range, k)}">${t}</a>`}</th>`;
  const name = r => r.title ? `<a href="${PUBLIC}/lesson/${encodeURIComponent(r.id)}/">${esc(r.title)}</a><br><a class="sub" href="/admin/series/${encodeURIComponent(r.series)}">${esc(r.seriesTitle)}</a>`
    : `<span class="ltr">${esc(r.id)}</span><br><small class="muted">لم يعد في الموقع</small>`;
  const lessons = region("أكثر الدروس", `<table class="stats"><thead><tr><th>الدرس</th>${head("p", "استماع")}${head("d", "تحميل")}<th><span class="sr">المقارنة</span></th></tr></thead><tbody>${
    top.map(r => `<tr><td>${name(r)}</td><td>${num(r.p)}</td><td>${num(r.d)}</td><td>${hbar(r[s.sort], max)}</td></tr>`).join("")}</tbody></table>`);

  const by = new Map(s.lib.series.map(x => [x.id, { id: x.id, title: x.title, p: 0, d: 0, heard: 0, n: 0 }]));
  for (const l of s.lib.lessons) if (l.src && by.has(l.series)) by.get(l.series).n++;
  for (const r of s.rows) { const x = by.get(r.series); if (x) { x.p += r.p; x.d += r.d; if (r.p) x.heard++; } }
  const list = [...by.values()].filter(x => x.n || x.p || x.d).sort((a, c) => c[s.sort] - a[s.sort] || c.p + c.d - a.p - a.d), smax = Math.max(1, ...list.map(x => x[s.sort]));
  const series = region("السلاسل", `<table class="stats"><thead><tr><th>السلسلة</th>${head("p", "استماع")}${head("d", "تحميل")}<th>دروس استُمع إليها</th><th><span class="sr">المقارنة</span></th></tr></thead><tbody>${
    list.map(x => `<tr><td><a href="/admin/series/${encodeURIComponent(x.id)}">${esc(x.title)}</a></td><td>${num(x.p)}</td><td>${num(x.d)}</td><td>${num(x.heard)} من ${num(x.n)}</td><td>${hbar(x[s.sort], smax)}</td></tr>`).join("")}</tbody></table>`);

  return show(`<div class="cards">${cards}</div>
<h2>الاستماع في كل ${UNIT[b.unit]}</h2>${chart(b)}
<h2>${s.sort === "d" ? "أكثر الدروس تحميلًا" : "أكثر الدروس استماعًا"}</h2>${lessons}
<h2>السلاسل</h2>${series}
<p><a class="btnlink" href="/admin/stats.csv?range=${s.range}" download>تنزيل كل الدروس في ملف Excel (CSV)</a></p>
<p class="muted">يُحسب الاستماع بعد ٣٠ ثانية من التشغيل الفعلي. بدأ العدّ في ${esc(hijriOf("", s.first))}، ولا يُحفظ شيء عن هوية الزائر. المرئيات غير محسوبة بعد.</p>`);
}

/* quoted cells; a leading = + - @ would run as a formula in Excel, so it gets an apostrophe */
const cell = v => { v = String(v ?? ""); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return `"${v.replace(/"/g, '""')}"`; };
export async function statsCsv(env, params, now) {
  const s = await readStats(env, params, now);
  const lines = [["الدرس", "السلسلة", "استماع", "تحميل", "الرابط"].map(cell).join(","),
    ...s.rows.map(r => [cell(r.title || r.id), cell(r.seriesTitle), r.p, r.d, cell(r.title ? `${PUBLIC}/lesson/${r.id}/` : "")].join(","))];
  return new Response("\ufeff" + lines.join("\r\n") + "\r\n", { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="hadadi-stats-${s.from}-${s.today}.csv"` } });
}
