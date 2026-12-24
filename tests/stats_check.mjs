/* «الإحصاءات» in the portal (worker/admin/stats.mjs): sums, periods, comparison, unknown lessons, buckets, CSV, then the page with the
   real library in Chromium (light desktop, dark phone): axe, no horizontal scroll, readable filters, the CSP.
   node --no-warnings tests/stats_check.mjs [folder for screenshots] */
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import { createRequire } from "node:module";
import { statsPage, statsCsv, readStats, buckets, sinceDay } from "../worker/admin/stats.mjs";
import { CSS } from "../worker/admin/html.mjs";
import { applyMedia } from "../site/js/core.js";
const { chromium } = createRequire(import.meta.url)("playwright");

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log("FAIL", m); } };
const read = f => fs.readFileSync(new URL("../" + f, import.meta.url), "utf8");
function database() {
  const sql = new DatabaseSync(":memory:"); sql.exec(read("db/migrations/0003_content.sql"));
  const stmt = (q, a = []) => ({ bind: (...b) => stmt(q, b), first: async () => sql.prepare(q).get(...a) ?? null, all: async () => ({ results: sql.prepare(q).all(...a) }) });
  return { sql, DB: { prepare: q => stmt(q) }, add: (day, id, p, d = 0) => { for (const [e, n] of [["play", p], ["download", d]]) if (n) sql.prepare("INSERT INTO stats_daily VALUES (?,?,?,?)").run(day, id, e, n); } };
}
const envOf = (db, lib) => ({ DB: db.DB, ASSETS: { fetch: async () => new Response(JSON.stringify(lib)) } });
const P = s => new URLSearchParams(s), user = { email: "adm@x.org", role: "admin" };
const NOW = new Date("2026-12-23T22:30:00Z");   // 1:30 AM on 24 December in Makkah

{
  const LIB = { series: [{ id: "a", title: "سلسلة <أ>" }, { id: "b", title: "ب" }], lessons: [{ id: "h_haddadi7-1", title: "=درس \"أول\"", series: "a", src: "x" }, { id: "h_haddadi7-2", title: "ثان", series: "a", src: "x" }, { id: "h_haddadi7-3", title: "ثالث", series: "b", src: "" }] };
  const db = database(), env = envOf(db, LIB);
  ok((await statsPage(env, user, P(""), NOW)).includes("لا توجد أرقام"), "empty table: a plain message");
  db.add("2026-12-24", "h_haddadi7-1", 5, 1); db.add("2026-12-18", "h_haddadi7-2", 3, 7); db.add("2026-12-17", "h_haddadi7-1", 4); db.add("2026-12-11", "h_haddadi7-9", 1);
  ok(sinceDay(7, NOW) === "2026-12-18", "7 days, today included, in Makkah days");
  let s = await readStats(env, P("range=7"), NOW);
  ok(s.total.p === 8 && s.total.d === 8, "7-day totals: " + JSON.stringify(s.total));
  ok(s.prev && s.prev.p === 5 && s.prev.d === 0, "the 7 days before: " + JSON.stringify(s.prev));
  ok(s.rows.map(r => r.id).join() === "h_haddadi7-1,h_haddadi7-2", "sorted by listens");
  ok((await readStats(env, P("range=7&sort=d"), NOW)).rows[0].id === "h_haddadi7-2", "sorted by downloads");
  s = await readStats(env, P("range=30"), NOW); ok(s.prev === null && s.total.p === 13, "no comparison with days before the counting began");
  ok((await readStats(env, P("range=x';--"), NOW)).range === "30", "unknown period -> 30 days");
  const html = await statsPage(env, user, P("range=7"), NOW);
  ok(html.includes("أكثر بنسبة ٦٠٪"), "+60% against the period before"); ok(html.includes("سلسلة &lt;أ&gt;") && !html.includes("<أ>"), "titles escaped");
  ok(!/ style=|<script(?! src)/.test(html), "no inline style or script (CSP)");
  ok((await statsPage(env, user, P("range=all"), NOW)).includes("لم يعد في الموقع"), "a lesson that left the site keeps its numbers");
  const r = await statsCsv(env, P("range=all"), NOW), csv = await r.text();   // text() drops the BOM
  ok(csv.includes(`"'=درس ""أول""","سلسلة <أ>",0,9,0,0,1,0,"https://h-haddadi.com/lesson/h_haddadi7-1/"`), "CSV quoted, no formulas: " + csv);
  ok(/hadadi-stats-2026-12-11-2026-12-24\.csv/.test(r.headers.get("content-disposition")), "CSV file name");
  /* after migration 0004 */
  ok(html.includes("0004_counts.sql"), "before the migration: a note, and the listens as before");
  db.sql.exec(read("db/migrations/0004_counts.sql"));
  const n = (day, kind, key, v) => db.sql.prepare("INSERT INTO stats_counts VALUES (?,?,?,?)").run(day, kind, key, v);
  n("2026-12-20", "visit", "new", 4); n("2026-12-21", "visit", "back", 6); n("2026-12-21", "sec", "h_haddadi7-1", 5400); n("2026-12-21", "finish", "h_haddadi7-1", 2); n("2026-12-21", "open", "h_haddadi7-3", 9);
  n("2026-12-21", "search", "الإمام", 3); n("2026-12-21", "search", "الامام", 2); n("2026-12-21", "nores", "<b>x</b>", 2); n("2026-12-21", "cc", "SA", 7); n("2026-12-21", "used", "", 20000); n("2026-12-21", "fail", "h_haddadi7-2", 1);
  const h2 = await statsPage(env, user, P("range=7"), NOW);
  ok(/<b>١٠<\/b><span>زيارة/.test(h2) && /<b>١.٥<\/b><span>ساعة استماع/.test(h2), "visits and hours");
  ok(/<td>الإمام<\/td><td>٥<\/td>/.test(h2), "two spellings of a word are one row"); ok(h2.includes("&lt;b&gt;x") && !h2.includes("<b>x</b>"), "search words escaped");
  ok(h2.includes("السعودية") && h2.includes("توقف العدّ") && h2.includes("صوتيات لم تعمل"), "country, capped day, failed audio"); ok(!/ style=/.test(h2), "still no inline style");
  ok((await readStats(env, P("range=7&sort=o"), NOW)).rows[0].id === "h_haddadi7-3", "sorted by page opens, opened but never played included");
  const days = [{ day: "2026-12-24", p: 2, d: 1 }, { day: "2025-12-24", p: 3, d: 0 }];
  for (const [from, unit, n] of [["2026-11-25", "day", 30], ["2026-09-26", "week", 13], ["2025-12-24", "week", 53], ["2025-10-01", "month", 0]]) {
    const b = buckets(days.filter(d => d.day >= from), from, "2026-12-24");
    ok(b.unit === unit && (!n || b.list.length === n) && b.list.reduce((t, x) => t + x.p, 0) === (from <= "2025-12-24" ? 5 : 2), `buckets from ${from}: ${b.unit} ${b.list.length}`);
  }
}

/* the page with the real library and made-up counts */
const lib = applyMedia(JSON.parse(read("site/data/library.json")), JSON.parse(read("site/data/media.json"))), db = database(), env = envOf(db, lib);
let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
for (let i = 0; i < 36; i++) { const day = new Date(Date.parse("2026-11-19") + i * 864e5), fri = day.getUTCDay() === 5, seen = new Set();
  for (let k = 0; k < (fri ? 22 : 9); k++) { const l = lib.lessons[Math.floor((1 - rnd() ** 3) * lib.lessons.length)]; if (l && !seen.has(l.id)) { seen.add(l.id); db.add(day.toISOString().slice(0, 10), l.id, 1 + Math.floor(rnd() * 6), Math.floor(rnd() * 3)); } } }
db.sql.exec(read("db/migrations/0004_counts.sql"));
{ const cat = JSON.parse(read("site/catalogue.json")); lib.lessons = [...lib.lessons, ...cat.lessons]; lib.series = [...lib.series, ...cat.series];
  const add = (day, kind, key, n) => db.sql.prepare("INSERT INTO stats_counts VALUES (?,?,?,?) ON CONFLICT DO UPDATE SET n=n+excluded.n").run(day, kind, key, n);
  for (let i = 0; i < 30; i++) { const day = new Date(Date.parse("2026-11-25") + i * 864e5).toISOString().slice(0, 10), v = 30 + Math.floor(rnd() * 50);
    add(day, "visit", "new", Math.floor(v / 3)); add(day, "visit", "back", v - Math.floor(v / 3));
    for (const [k, key, n] of [["src", "direct", v * .5], ["src", "search", v * .3], ["src", "telegram", v * .2], ["cc", "SA", v * .7], ["cc", "YE", v * .2], ["cc", "GB", v * .1], ["dev", "phone", v * .8], ["dev", "computer", v * .2], ["lang", "ar", v * .9], ["lang", "en", v * .1], ["page", "/", v], ["page", "/series/tawhid/", 9], ["page", "/sermons/signs-of-winter/", 4], ["pdf", "signs-of-winter", 1], ["search", "التوحيد", 3], ["nores", "صلة الرحم", 1], ["search", "صلة الرحم", 1], ["video", cat.lessons[i].id, 3], ["nf", "/lesson/h_haddadi7-9999/", 1]]) add(day, k, key, Math.max(1, Math.floor(n))); }
  for (const r of db.sql.prepare("SELECT * FROM stats_daily WHERE event='play' AND day>='2026-11-25'").all()) { add(r.day, "open", r.lesson_id, r.n * 2); add(r.day, "sec", r.lesson_id, r.n * 1100); if (r.n > 2) add(r.day, "finish", r.lesson_id, 2); } }
const CSP = /"content-security-policy": "([^"]+)"/.exec(read("worker/admin/index.mjs"))[1], out = process.argv[2];
const axe = read("node_modules/axe-core/axe.min.js"), browser = await chromium.launch();
for (const [name, opt] of [["desktop", { colorScheme: "light", viewport: { width: 1280, height: 900 } }], ["phone", { colorScheme: "dark", viewport: { width: 390, height: 844 } }]]) {
  const ctx = await browser.newContext({ ...opt, deviceScaleFactor: out ? 2 : 1 }), page = await ctx.newPage(), errors = [];
  page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
  await page.route("**/*", async r => { const u = new URL(r.request().url());
    if (u.pathname === "/admin/admin.css") return r.fulfill({ contentType: "text/css", body: CSS });
    if (u.pathname !== "/admin/stats") return r.fulfill({ status: 200, contentType: "image/svg+xml", body: "<svg xmlns='http://www.w3.org/2000/svg'/>" });
    return r.fulfill({ contentType: "text/html; charset=utf-8", headers: { "content-security-policy": CSP }, body: await statsPage(env, user, u.searchParams, NOW) }); });
  for (const range of ["30", "90"]) {
    await page.goto("https://admin.h-haddadi.com/admin/stats?range=" + range);
    if (out && range === "30") await page.screenshot({ path: `${out}/stats-${name}.png`, fullPage: name === "desktop" });
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `no horizontal scroll ${name} ${range}`);
    ok(await page.evaluate(() => [...document.querySelectorAll(".hbar rect")][0].getBoundingClientRect().width > 20), `comparison bars drawn ${name}`);
    await page.evaluate(axe);
    const v = await page.evaluate(async () => (await axe.run(document, { resultTypes: ["violations"] })).violations.map(x => x.id + ": " + x.nodes.map(n => n.target).slice(0, 3).join(" ")));
    ok(!v.length, `axe ${name} ${range}: ${v.join(" | ")}`);
  }
  ok(!errors.length, `no console errors (${name}): ${errors.join(" | ")}`);
  await ctx.close();
}
await browser.close();
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
