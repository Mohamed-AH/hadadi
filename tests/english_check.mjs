// English edition check: /en/ twins, hreflang, sermon translations, the Arabic-side mentions, the Markdown renderer's
// escaping, and (with a server) the language switch in a browser.
// Usage:  node scripts/build.mjs && (cd dist && python3 -m http.server 8000) &  node tests/english_check.mjs http://localhost:8000
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { render, frontMatter } from "../scripts/md.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), DIST = path.join(ROOT, "dist");
const BASE = (process.argv[2] || "http://localhost:8000").replace(/\/$/, "");
let pass = 0, fail = 0;
const ok = (c, msg) => { if (c) pass++; else { fail++; console.log("FAIL " + msg); } };
const read = p => fs.readFileSync(path.join(DIST, p), "utf8");

// 1. Every Arabic page has an English twin (admin and the English tree itself aside).
const pages = [];
(function walk(d) {
  for (const e of fs.readdirSync(path.join(DIST, d), { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) { if (!(d === "" && ["en", "admin", "data", "js", "fonts", "og", "pdf"].includes(e.name))) walk(p); }
    else if (e.name === "index.html") pages.push(p);
  }
})("");
ok(pages.length > 600, `Arabic pages found: ${pages.length}`);
const missing = pages.filter(p => !fs.existsSync(path.join(DIST, "en", p)));
ok(!missing.length, `Arabic pages without an English twin: ${missing.slice(0, 5).join(", ")}`);

// 2. Language, direction, hreflang, robots.
for (const [p, lang, dir] of [["index.html", "ar", "rtl"], ["en/index.html", "en", "ltr"], ["en/lesson/h_haddadi7-1339/index.html", "en", "ltr"], ["en/sermons/index.html", "en", "ltr"]]) {
  const h = read(p);
  ok(h.includes(`<html lang="${lang}" dir="${dir}"`), `${p}: lang=${lang} dir=${dir}`);
}
for (const p of ["lesson/h_haddadi7-1339/index.html", "en/lesson/h_haddadi7-1339/index.html", "series/khutab/index.html", "en/series/khutab/index.html"]) {
  const h = read(p), id = p.replace(/^en\//, "").replace(/index\.html$/, "");
  ok(h.includes(`hreflang="ar" href="https://h-haddadi.com/${id}"`) && h.includes(`hreflang="en" href="https://h-haddadi.com/en/${id}"`) && h.includes('hreflang="x-default"'), `${p}: hreflang pair`);
}
ok(/name="robots" content="noindex, follow"/.test(read("en/lesson/h_haddadi7-1339/index.html")), "English lesson pages are noindex, follow");
ok(/name="robots" content="index/.test(read("en/index.html")), "English home is indexed");
ok(/name="robots" content="index/.test(read("lesson/h_haddadi7-1339/index.html")), "Arabic lesson stays indexed");
const sm = read("sitemap.xml");
ok(sm.includes("xmlns:xhtml") && sm.includes('hreflang="en" href="https://h-haddadi.com/en/series/khutab/"'), "sitemap carries hreflang");
ok(!sm.includes("/en/lesson/"), "sitemap leaves out noindex English lesson pages");
ok(sm.includes("/en/sermons/signs-of-winter/"), "sitemap lists the sermon pages");

// 3. Sermon translations: list, pages, PDFs, link to the Arabic khutba.
const lib = JSON.parse(read("data/library.json"));
const tr = lib.translations || [];
ok(tr.length >= 5, `translations in library.json: ${tr.length}`);
ok(tr.every(x => !("body" in x) && !("html" in x)), "library.json carries sermon metadata only, not the text");
const list = read("en/sermons/index.html");
for (const x of tr) {
  ok(list.includes(`href="/en/sermons/${x.slug}/"`), `/en/sermons/ lists ${x.slug}`);
  const h = read(`en/sermons/${x.slug}/index.html`);
  ok(h.includes('class="s-body"') && !/Page not found/.test(h), `${x.slug}: reading page has the text`);
  ok(h.includes('"translationOfWork"') || !x.lesson, `${x.slug}: structured data names the Arabic khutba`);
  const pdf = path.join(DIST, x.pdf || "");
  ok(x.pdf && fs.existsSync(pdf) && fs.statSync(pdf).size < 1024 * 1024, `${x.slug}: PDF present and under 1 MB`);
  if (x.lesson) {
    ok(h.includes(`href="/en/lesson/${x.lesson}/"`), `${x.slug}: links the original Arabic khutba (its player page)`);
    ok(read(`lesson/${x.lesson}/index.html`).includes(`class="tr-line" href="/en/sermons/${x.slug}/"`), `${x.lesson}: Arabic page links its translation`);
  }
}
ok(read("en/index.html").includes('class="sfeat'), "English home features the sermons");
ok(read("en/index.html").includes(`<h3>${tr[0].title.replace(/&/g, "&amp;")}`) && !/\[object /.test(read("en/index.html") + read("en/sermons/index.html")), "sermon cards show their titles as headings");
ok(read("en/sermons/responsibility-of-raising-children/index.html").includes(`class="s-pair"`) && read("en/sermons/responsibility-of-raising-children/index.html").includes(`href="/en/sermons/mercy-and-raising-children/"`) && read("en/sermons/mercy-and-raising-children/index.html").includes(`href="/en/sermons/responsibility-of-raising-children/"`), "a khutba and the lesson after it link each other");
ok(tr.findIndex(x => x.slug === "mercy-and-raising-children") + 1 === tr.findIndex(x => x.slug === "responsibility-of-raising-children"), "the lesson is listed right after its khutba");
ok(!read("index.html").includes("/en/sermons/"), "Arabic home does not advertise the translations");
ok(read("series/khutab/index.html").includes("/en/sermons/"), "Arabic khutab page mentions the translations once");

// 4. The Markdown renderer escapes what it is given.
const r = render('## Hi <script>alert(1)</script>\n\nText <img src=x onerror=alert(1)> [x](javascript:alert(1)) [ok](https://quran.com/1)\n\n> "q"\n> -- <b>src</b>\n\n| a | b |\n|---|---|\n| <i>1</i> | 2 |');
ok(!/<script|<img|<b>|<i>|href="javascript:/i.test(r.html), "md renderer escapes HTML and drops javascript: links");
ok(r.html.includes('href="https://quran.com/1"'), "md renderer keeps https links");
ok(r.toc.length === 1 && r.toc[0].id, "md renderer builds the contents list");
const fm = frontMatter("---\ntitle: A: b\ndate: 2026-11-20\n---\nBody");
ok(fm.meta.title === "A: b" && fm.meta.date === "2026-11-20" && fm.body.trim() === "Body", "front matter parses");

// 5. In a browser: switching language, client-side navigation inside one language, sermon pages after load.
let up = false;
// node:http, not fetch: undici trips over python's http.server closing the connection.
up = await new Promise(res => { const q = http.get(BASE + "/en/", r => { r.resume(); res(r.statusCode === 200); }); q.on("error", () => res(false)); });
if (!up) console.log(`(no server at ${BASE}: browser checks skipped)`);
else {
  const { chromium } = await import("playwright");
  const b = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
  const pg = await b.newPage(), errs = [];
  pg.on("pageerror", e => errs.push(e.message));
  await pg.goto(BASE + "/en/series/khutab/", { waitUntil: "networkidle" });
  await pg.click(".list a[href^='/en/lesson/']");
  await pg.waitForURL(/\/en\/lesson\//);
  ok(await pg.evaluate(() => document.documentElement.lang) === "en", "English lesson link stays English");
  const alt = await pg.getAttribute(".lang-sw", "href");
  ok(/^\/lesson\//.test(alt || ""), `language switch points to the same lesson in Arabic (${alt})`);
  await pg.click(".lang-sw");
  await pg.waitForURL(/\/lesson\//);
  await pg.waitForLoadState("networkidle");
  ok(await pg.evaluate(() => document.documentElement.lang + document.documentElement.dir) === "arrtl", "switch to Arabic reloads as an RTL page");
  await pg.goto(BASE + "/en/", { waitUntil: "networkidle" });
  await pg.click(".scard-l");
  await pg.waitForURL(/\/en\/sermons\/[^/]+\/$/);
  await pg.waitForLoadState("networkidle");
  ok(await pg.locator(".s-body p").count() > 10, "sermon page shows its text after navigating from the home page");
  await pg.goto(BASE + "/en/sermons/signs-of-winter/", { waitUntil: "networkidle" });
  await pg.waitForTimeout(800);
  ok(await pg.locator(".s-body p").count() > 10 && !(await pg.content()).includes("Page not found"), "sermon page keeps its text after hydration");
  ok(!errs.length, "no page errors: " + errs.join(" / "));
  await b.close();
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
