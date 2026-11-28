#!/usr/bin/env node
/* Makes the PDF of each sermon translation from its text (data/translations/<slug>.md) -> site/pdf/<slug>.pdf (owner 2026-11-28:
   "optimise the PDFs; they should look good on desktop and on mobile").

   The translators' PDFs were phone-shaped (≈108 × 192 mm) web-page prints with Type 3 fonts; these are typeset again from the same
   words in the site's own fonts (subset, embedded as real text), on a 135 × 210 mm page: narrow enough to read on a phone without
   zooming, a normal book page on a desktop. Links to quran.com and sunnah.com stay clickable.

   Needs Chromium through Playwright (installed in the cloud sessions; elsewhere: npm i playwright && npx playwright install chromium).
     node tools/sermon_pdf.mjs                 # every translation
     node tools/sermon_pdf.mjs signs-of-winter # one */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import { render, frontMatter } from "../scripts/md.mjs";
import { LOGO, NAME_EN, SITE, esc, fmtDate, fmtGreg, setLang } from "../site/js/core.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIR = path.join(ROOT, "data", "translations"), OUT = path.join(ROOT, "site", "pdf");
const font = f => pathToFileURL(path.join(ROOT, "site", "fonts", f)).href;
const { chromium } = createRequire(import.meta.url)("playwright");
setLang("en");

const CSS = `
@font-face{font-family:Markazi;src:url(${font("markazi-text-latin-400-normal.woff2")});font-weight:400}
@font-face{font-family:Markazi;src:url(${font("markazi-text-latin-600-normal.woff2")});font-weight:600 700}
@font-face{font-family:Markazi;src:url(${font("markazi-text-arabic-400-normal.woff2")});font-weight:400;unicode-range:U+0600-06FF,U+FB50-FDFF,U+FE70-FEFC}
@font-face{font-family:Kufi;src:url(${font("reem-kufi-latin-700-normal.woff2")});font-weight:700}
@font-face{font-family:Messiri;src:url(${font("el-messiri-latin-500-normal.woff2")});font-weight:400 500}
@font-face{font-family:Messiri;src:url(${font("el-messiri-latin-700-normal.woff2")});font-weight:600 700}
@font-face{font-family:Salawat;src:url(${font("amiri-salawat.woff2")});unicode-range:U+FDF2,U+FDFA-FDFB}
@page{size:135mm 210mm;margin:14mm 13mm 15mm;
  @bottom-left{font:500 7pt/1 Messiri,sans-serif;color:#8a7764;vertical-align:middle}
  @bottom-right{content:counter(page) " / " counter(pages);font:500 7pt/1 Messiri,sans-serif;color:#8a7764;vertical-align:middle}}
@page:first{margin-top:0}
*{box-sizing:border-box}
html{-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{margin:0;font:400 12.4pt/1.5 Markazi,Salawat,serif;color:#2b2119;hyphens:auto;text-align:left;orphans:3;widows:3}
a{color:#1d6a65;text-decoration:none}
.cover{margin:0 -13mm 7mm;padding:12mm 13mm 8mm;background:#3a2a1e;color:#f6ead8;border-bottom:3px solid #b5652e}
.mark{display:flex;align-items:center;gap:3mm;color:#e0b48a;font:600 8.6pt/1.3 Messiri,Salawat,sans-serif;letter-spacing:.05em;text-transform:uppercase}
.mark svg{width:8mm;height:11mm;flex:none}
h1{font:700 21pt/1.18 Kufi,Salawat,sans-serif;margin:5mm 0 3mm;color:#fbf1e2;hyphens:none}
.sum{font-size:11.4pt;line-height:1.45;color:#dcc9b0;margin:0 0 4mm}
.meta{font:400 8.8pt/1.6 Messiri,Salawat,sans-serif;color:#dcc9b0}
.meta b{color:#e0b48a;font-weight:600}
.meta .ar{font:400 11pt/1.5 Markazi,serif;direction:rtl;unicode-bidi:isolate}
h2{font:700 15pt/1.25 Kufi,Salawat,sans-serif;color:#2b2119;margin:6mm 0 2.5mm;padding-top:3mm;border-top:1.2pt solid #e3d5c0;break-after:avoid;hyphens:none}
h2:first-child{border-top:0;padding-top:0;margin-top:0}
h3{font:700 11.6pt/1.3 Messiri,Salawat,sans-serif;color:#b5652e;margin:5mm 0 1.6mm;break-after:avoid;hyphens:none}
h4{font:700 10.8pt/1.3 Messiri,Salawat,sans-serif;margin:4mm 0 1.4mm;break-after:avoid}
p{margin:0 0 2.6mm}
blockquote{margin:3mm 0 3.6mm;padding:2.6mm 3.6mm 2.2mm;border-left:2.2pt solid #e0b48a;background:#f6ecdc;border-radius:1mm;break-inside:avoid}
blockquote p{font-style:italic;margin:0 0 1.4mm;font-size:12.6pt;line-height:1.42}
blockquote footer{font:400 8.4pt/1.45 Messiri,Salawat,sans-serif;color:#1d6a65}
.note{font-size:10.6pt;line-height:1.42;color:#6b5846;padding-left:3mm;border-left:1pt solid #e3d5c0}
ul,ol{margin:0 0 3mm;padding-left:5mm}
li{margin:0 0 1.4mm;font-size:11pt;line-height:1.42}
li::marker{color:#b5652e}
.tbl{margin:2mm 0 4mm}
table{width:100%;border-collapse:collapse;font:400 8.2pt/1.4 Messiri,Salawat,sans-serif}
th{background:#3a2a1e;color:#f6ead8;text-align:left;padding:1.6mm 2mm;font-weight:600}
td{padding:1.4mm 2mm;border-top:.5pt solid #e3d5c0;vertical-align:top}
tr{break-inside:avoid}
tr:nth-child(even) td{background:#f8f0e4}
.end{margin-top:7mm;padding-top:3mm;border-top:1.2pt solid #e3d5c0;font:400 8.6pt/1.55 Messiri,Salawat,sans-serif;color:#6b5846;break-inside:avoid}
`;

const cssStr = s => '"' + String(s).replace(/[\\"<>\n]/g, c => "\\" + c.charCodeAt(0).toString(16) + " ") + '"';
function page(meta, slug, r) {
  const url = `${SITE}/en/sermons/${slug}/`, when = meta.date ? `${fmtDate(meta.date)} · ${fmtGreg(meta.date)}` : "";
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(meta.title)}</title><style>${CSS}@page{@bottom-left{content:${cssStr(meta.title.slice(0, 70))}}}</style></head><body>
<header class="cover"><div class="mark">${LOGO}<span>${meta.kind === "lesson" ? "Lesson after the Friday sermon" : "Friday sermon"} · English translation</span></div>
<h1>${esc(meta.title)}</h1>${meta.summary ? `<p class="sum">${esc(meta.summary)}</p>` : ""}
<div class="meta"><b>${esc(NAME_EN)}</b>${when ? ` · ${esc(when)}` : ""}${meta.title_ar ? ` · <span class="ar" lang="ar">${esc(meta.title_ar)}</span>` : ""}<br><a href="${esc(url)}" style="color:#e0b48a">${esc(url.replace(/^https:\/\//, ""))}</a></div></header>
<main>${r.html}</main>
<p class="end">Translated from the Arabic recording of the ${meta.kind === "lesson" ? "lesson given after the Friday khutbah" : "Friday khutbah"} of ${esc(NAME_EN)}. Qur'an and hadith references link to quran.com and sunnah.com.
The recording, this translation and the Sheikh's other lessons: <a href="${esc(url)}">${esc(url.replace(/^https:\/\//, ""))}</a></p>
</body></html>`;
}

const only = process.argv.slice(2);
const files = fs.readdirSync(DIR).filter(f => f.endsWith(".md") && (!only.length || only.includes(f.slice(0, -3))));
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
for (const f of files) {
  const slug = f.slice(0, -3), { meta, body } = frontMatter(fs.readFileSync(path.join(DIR, f), "utf8"));
  const tmp = path.join(OUT, `.${slug}.html`);
  fs.writeFileSync(tmp, page(meta, slug, render(body)));
  const pg = await browser.newPage();
  await pg.goto(pathToFileURL(tmp).href, { waitUntil: "networkidle" });
  await pg.evaluate(() => document.fonts.ready);
  const out = path.join(OUT, slug + ".pdf");
  await pg.pdf({ path: out, width: "135mm", height: "210mm", printBackground: true, preferCSSPageSize: true, tagged: true, outline: true });
  await pg.close(); fs.rmSync(tmp);
  console.log(`site/pdf/${slug}.pdf  ${Math.round(fs.statSync(out).size / 1024)} KB`);
}
await browser.close();
