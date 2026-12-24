/* The anonymous counters in the Worker (worker/stats.js): batches, what is refused, the country, the daily cap, the 90-day tidy-up, and
   the state before migration 0004 is run.   node --no-warnings tests/counts_check.mjs */
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import { event, clean, searchWord, DAY_CAP } from "../worker/stats.js";
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log("FAIL", m); } };
const mig = f => fs.readFileSync(new URL(`../db/migrations/${f}`, import.meta.url), "utf8");
function database(...files) {
  const sql = new DatabaseSync(":memory:"); files.forEach(f => sql.exec(mig(f)));
  const stmt = (q, a = []) => { sql.prepare(q); return { bind: (...b) => stmt(q, b), first: async () => sql.prepare(q).get(...a) ?? null, _run: () => sql.prepare(q).run(...a) }; };
  return { sql, DB: { prepare: q => { try { return stmt(q); } catch (e) { return { bind() { return this; }, first: async () => { throw e; }, _run() { throw e; } }; } }, batch: async l => { sql.exec("BEGIN"); try { l.forEach(s => s._run()); sql.exec("COMMIT"); } catch (e) { sql.exec("ROLLBACK"); throw e; } } } };
}
const post = (db, body, now, cf, h = { "sec-fetch-site": "same-origin" }) => { const t = typeof body === "string" ? body : JSON.stringify(body), r = new Request("https://h-haddadi.com/api/event", { method: "POST", headers: { "content-length": String(t.length), ...h }, body: t });
  if (cf) Object.defineProperty(r, "cf", { value: cf }); return event(r, { DB: db.DB }, now); };
const D1 = new Date("2026-12-24T10:00:00Z");
const db = database("0003_content.sql", "0004_counts.sql"), get = (k, key) => db.sql.prepare("SELECT SUM(n) n FROM stats_counts WHERE kind=? AND key=?").get(k, key).n;

const L = "h_haddadi7-12";
await post(db, { c: [["visit", "new", 1], ["src", "telegram", 1], ["open", L, 1], ["play", L, 1], ["sec", L, 95], ["finish", L, 1], ["search", "  الصِّيَام ", 1], ["page", "/series/tawhid/", 1], ["video", "-tlGViJBjoQ", 1], ["nf", "/lesson/%D8%A7/", 1]] }, D1, { country: "SA" });
ok(get("visit", "new") === 1 && get("src", "telegram") === 1 && get("cc", "SA") === 1, "visit, source and country");
ok(get("sec", L) === 95 && get("finish", L) === 1 && get("open", L) === 1 && get("video", "-tlGViJBjoQ") === 1 && get("page", "/series/tawhid/") === 1 && get("nf", "/lesson/%D8%A7/") === 1, "lesson, video, page and missing page");
ok(get("search", "الصيام") === 1, "search word without marks and spaces");
ok(db.sql.prepare("SELECT n FROM stats_daily WHERE lesson_id=? AND event='play'").get(L).n === 1, "a listen still goes to stats_daily");
await post(db, { id: L, e: "play" }, D1); ok(db.sql.prepare("SELECT n FROM stats_daily").get().n === 2, "the old single event still counts");
await post(db, { c: [["open", L, 1]] }, D1, { country: "SA" }); ok(get("open", L) === 2 && get("cc", "SA") === 1, "counts add up; the country only with a visit");

const c = b => clean(b).counts.length + clean(b).daily.length;
ok(c({ c: [["visit", "x", 1], ["src", "evil", 1], ["used", "", 1], ["cc", "SA", 1], ["constructor", "a", 1], ["__proto__", "a", 1], ["page", "/a b/", 1], ["page", "/../x", 1], ["open", "<b>", 1], ["sec", L, -5], ["sec", L, 1.5], ["play", "x'; DROP", 1], ["nf", "/x?email=a@b.c", 1], "x", null] }) === 0, "unknown kinds, keys and numbers refused");
ok(clean({ c: [["sec", L, 1e9]] }).counts[0][2] === 14400 && clean({ c: [["open", L, 500]] }).counts[0][2] === 3, "one batch cannot add much");
ok(clean({ c: Array.from({ length: 500 }, (_, i) => ["open", "h_haddadi7-" + (i + 1), 1]) }).counts.length === 60, "60 items at most");
for (const w of ["a@b.com", "0501234567", "٠٥٠١٢٣٤٥٦٧", "https://x.y", "www.x", "x".repeat(61), "ا", "<script>"]) ok(searchWord(w) === "", "search refused: " + w);
ok(searchWord("الدرس ١٢") === "الدرس ١٢", "a lesson number is a fine search");
for (const b of ["", "x", "null", "[]", "{}", '{"c":{}}', "x".repeat(9000)]) ok((await post(db, b, D1)).status === 204, "bad body -> 204");
const before = get("open", L); await post(db, { c: [["open", L, 1]] }, D1, null, { origin: "https://evil.example" }); ok(get("open", L) === before, "cross-origin not counted");

const D2 = new Date("2027-03-25T10:00:00Z");   // 91 days later
await post(db, { c: [["open", L, 1]] }, D2);
ok(!get("search", "الصيام") && !get("nf", "/lesson/%D8%A7/") && get("finish", L) === 1, "words and missing pages deleted after 90 days, the totals stay");
db.sql.prepare("UPDATE stats_counts SET n=? WHERE kind='used' AND day='2027-03-25'").run(DAY_CAP);
await post(db, { c: [["open", "h_haddadi7-77", 1], ["play", "h_haddadi7-77", 1]] }, D2);
ok(!get("open", "h_haddadi7-77") && !db.sql.prepare("SELECT 1 FROM stats_daily WHERE lesson_id='h_haddadi7-77'").get(), "nothing written past the daily cap");
await post(db, { c: [["open", "h_haddadi7-77", 1]] }, new Date("2027-03-26T10:00:00Z")); ok(get("open", "h_haddadi7-77") === 1, "counting again the next day");

const old = database("0003_content.sql"), err = console.error; console.error = () => {};
await post(old, { c: [["visit", "new", 1], ["play", L, 1]] }, D1); console.error = err;
ok(old.sql.prepare("SELECT n FROM stats_daily").get().n === 1, "before migration 0004: listens still counted");
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
