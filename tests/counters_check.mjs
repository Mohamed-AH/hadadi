// The counters in the browser (site/js/count.js, app.js): one batch when the page is hidden, a «play» only after 30 s of real
// listening, once per lesson; page opens, searches, videos, missing pages, sources, the once-a-day visit and ?count=off.
// Needs the player build:
//   MEDIA_JSON=tests/fixtures/media.json node scripts/build.mjs && (cd dist && python3 -m http.server 8000) &
//   node tests/counters_check.mjs http://localhost:8000
import { chromium } from "playwright";
import fs from "node:fs";
import { execFileSync } from "node:child_process";
import { clean } from "../worker/stats.js";
const B = (process.argv[2] || "http://localhost:8000").replace(/\/$/, "");
const dir = fs.mkdtempSync("/tmp/claude-counters-");
execFileSync("ffmpeg", ["-v", "error", "-f", "lavfi", "-i", "sine=frequency=330:duration=60", "-c:a", "libopus", "-b:a", "24k", `${dir}/t.ogg`]);
const TONE = fs.readFileSync(`${dir}/t.ogg`), L = "h_haddadi7-1241";
let ok = 0, bad = 0;
const t = (n, c, info = "") => c ? ok++ : (bad++, console.log("  FAIL:", n, info));
const b = await chromium.launch();
async function visitor({ marker = true, ...opt } = {}) {
  const ctx = await b.newContext(opt), bodies = [], errs = [];
  if (marker) await ctx.addInitScript(() => { window.__count = true; });
  await ctx.route("https://media.test/**", r => r.fulfill({ status: 200, contentType: "audio/ogg", body: TONE }));
  await ctx.route("**/api/event", r => { bodies.push(r.request().postData()); r.fulfill({ status: 204 }); });
  await ctx.route("**/dl/**", r => r.fulfill({ status: 200, contentType: "audio/mp4", body: "x" }));
  await ctx.route(/youtube-nocookie|cloudflareinsights/, r => r.fulfill({ status: 200, contentType: "text/html", body: "" }));
  const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message));
  const hide = async () => {   // the visitor switches away and comes back; returns what was sent as "kind key" -> n
    const from = bodies.length;
    for (const h of [true, false]) await p.evaluate(h => { Object.defineProperty(document, "hidden", { configurable: true, get: () => h }); document.dispatchEvent(new Event("visibilitychange")); }, h);
    await p.evaluate(() => { delete document.hidden; }); await p.waitForTimeout(250);
    const items = bodies.slice(from).flatMap(x => JSON.parse(x).c); return { m: Object.fromEntries(items.map(([k, key, n]) => [k + " " + key, n])), items };
  };
  return { ctx, p, bodies, errs, hide };
}
const go = async (p, u) => { await p.goto(B + u); await p.waitForFunction(() => performance.getEntriesByType("resource").some(r => /library\.json/.test(r.name)), null, { timeout: 15000 }); await p.waitForTimeout(400); };

async function listening() {
  const { p, bodies, errs, hide, ctx } = await visitor();
  await go(p, `/lesson/${L}/?from=telegram`);
  t("the tag leaves the address bar", !p.url().includes("from="), p.url());
  await p.click("#lp-play"); await p.waitForTimeout(1500);
  await p.evaluate(() => { document.getElementById("d-aud").playbackRate = 4; });
  t("nothing sent while the page is open", bodies.length === 0, bodies.join());
  let r = await hide();
  t("first visit, its source, language and the lesson page", r.m["visit new"] === 1 && r.m["src telegram"] === 1 && r.m["lang ar"] === 1 && r.m["dev computer"] === 1 && r.m["open " + L] === 1, JSON.stringify(r.m));
  t("no play in the first seconds", !r.m["play " + L]);
  await p.waitForFunction(() => document.getElementById("d-aud").currentTime > 34, null, { timeout: 30000 });
  r = await hide();
  t("one play after 30 s of listening, and the seconds", r.m["play " + L] === 1 && r.m["sec " + L] >= 20 && !r.m["visit new"] && !r.m["visit back"], JSON.stringify(r.m));
  t("the Worker accepts every item", clean({ c: r.items }).daily.length + clean({ c: r.items }).counts.length === r.items.length);
  const dl = p.locator("a[download]").first(); await dl.evaluate(a => a.addEventListener("click", e => e.preventDefault())); await dl.click(); await dl.click();
  await p.waitForFunction(id => !document.getElementById("d-link").href.includes(id), L, { timeout: 30000 });   // it ended and the next lesson started
  r = await hide();
  t("the end of the lesson counted once, one download, no second play", r.m["finish " + L] === 1 && r.m["download " + L] === 1 && !r.m["play " + L], JSON.stringify(r.m));
  t("no page errors", !errs.length, errs.join(" | ")); await ctx.close();
}
async function browsing() {
  const { p, errs, hide, ctx } = await visitor({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 800 } });
  await go(p, "/search/"); await p.fill("#q", "التو"); await p.waitForTimeout(400); await p.fill("#q", "التوحيد"); await p.waitForTimeout(2900);
  await p.fill("#q", "ظظظظ"); await p.waitForTimeout(2900);
  let r = await hide();
  t("whole words only; no result marked", r.m["search التوحيد"] === 1 && !r.m["search التو"] && r.m["search ظظظظ"] === 1 && r.m["nores ظظظظ"] === 1 && !r.m["nores التوحيد"] && r.m["page /search/"] === 1, JSON.stringify(r.m));
  t("phone, direct", r.m["dev phone"] === 1 && r.m["src direct"] === 1);
  const vid = JSON.parse(fs.readFileSync(new URL("../site/catalogue.json", import.meta.url))).lessons[0].id;
  await go(p, `/lesson/${vid}/`); await p.click(".lite-play"); r = await hide();
  t("a video counted on play; the visit only once a day", r.m["video " + vid] === 1 && r.m["open " + vid] === 1 && !Object.keys(r.m).some(k => k.startsWith("visit")), JSON.stringify(r.m));
  await go(p, "/en/sermons/signs-of-winter/"); r = await hide(); t("a translation opened", r.m["page /sermons/signs-of-winter/"] === 1, JSON.stringify(r.m));
  await p.route("**/lesson/gone/", async rt => rt.fulfill({ status: 404, contentType: "text/html", body: fs.readFileSync(new URL("../dist/404.html", import.meta.url)) }));
  await go(p, "/lesson/gone/"); r = await hide(); t("a missing page", r.m["nf /lesson/gone/"] === 1, JSON.stringify(r.m));
  await p.evaluate(() => localStorage.setItem("seen", "2026-01-01")); await go(p, "/"); r = await hide(); t("another day: a returning visitor", r.m["visit back"] === 1, JSON.stringify(r.m));
  await go(p, "/?count=off"); t("this device switched off, with a note", (await p.textContent(".count-note")).includes("لن تُحسب") && !p.url().includes("count="));
  await go(p, "/schedule/"); r = await hide(); t("nothing sent from a switched-off device", !r.items.length, JSON.stringify(r.m));
  t("no page errors", !errs.length, errs.join(" | ")); await ctx.close();
}
async function robot() { const { p, hide, ctx } = await visitor({ marker: false }); await go(p, "/"); t("automated browsers are not counted", !(await hide()).items.length); await ctx.close(); }
await Promise.all([listening(), browsing(), robot()]);
await b.close();
fs.rmSync(dir, { recursive: true, force: true });
console.log(`${ok} passed, ${bad} failed`);
process.exit(bad ? 1 : 0);
