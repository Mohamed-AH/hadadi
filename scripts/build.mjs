#!/usr/bin/env node
/* Pre-renders the site: site/ (+ data) -> dist/ with one real HTML file per page, sitemap.xml, robots.txt, _redirects, 404.html.
   No dependencies. Run:  node scripts/build.mjs   (wrangler.jsonc runs it automatically on every deploy). */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { init, setAnnouncements, applyMedia, mergeLibraries, state, SITE, byId, seriesById, SECTIONS, secById, isFlat, href, SCHEDULE, hasContact, setLang, otherLang, lessonDay } from "../site/js/core.js";
import { loadSermons } from "./sermons.mjs";
import { loadPortal, mergePortal } from "./portal.mjs";
import { manifest, pwaHead } from "./pwa.mjs";
import { resolve, notFoundPage, chromeTop, chromeBottom, footer, headHtml, hasDocs } from "../site/js/views.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = path.join(ROOT, "site"), OUT = path.join(ROOT, "dist");
const readJSON = (f, optional = false) => { try { return JSON.parse(fs.readFileSync(path.join(SRC, f), "utf8")); } catch (e) { if (optional) return null; throw e; } };

const t0 = Date.now();
/* MEDIA_JSON=<file>: build with another media manifest (tests/player_check.mjs uses tests/fixtures/media.json) */
const MEDIA0 = process.env.MEDIA_JSON ? JSON.parse(fs.readFileSync(path.resolve(process.env.MEDIA_JSON), "utf8")) : readJSON("data/media.json", true);
const ALL0 = mergeLibraries(readJSON("data/library.json", true), readJSON("data/makkah.json", true), readJSON("data/from_videos.json", true));   // library.json + lessons imported from makkahscholars.org + audio-series gaps filled from the videos (tools/video_gaps.py)
/* the admin portal's published uploads and added lessons (scripts/portal.mjs: on Cloudflare's build, from /api/published) */
const { lib: ALL, media: MEDIA } = mergePortal(ALL0, MEDIA0, await loadPortal());
/* Lessons without hosted audio stay published (hadadi owner 2026-11-17: keep every lesson while the audio is uploaded; a hosted
   lesson gets the player, the rest keep their Telegram button). HIDE_UNHOSTED=1 switches to the Jabri rule: only lessons whose
   audio we host are published, and a series with none hosted waits. MEDIA_JSON test builds always keep every lesson. */
const hosted = MEDIA && !process.env.MEDIA_JSON && process.env.HIDE_UNHOSTED ? new Set(applyMedia(ALL, MEDIA).lessons.filter(l => l.src).map(l => l.id)) : null;
const LIB = hosted ? (ls => ({ ...ALL, lessons: ls, series: (ALL.series || []).filter(s => ls.some(l => l.series === s.id)) }))((ALL.lessons || []).filter(l => hosted.has(l.id))) : ALL;
if (hosted) console.log(`${(ALL.lessons || []).length - LIB.lessons.length} lessons wait for hosted audio (HIDE_UNHOSTED is set)`);
init(readJSON("catalogue.json"), LIB, readJSON("data/bio.json", true), MEDIA);
const DB = state.DB;
setAnnouncements(readJSON("data/announcements.json", true));   // posters whose end date has passed are left out
/* English translations of khutab (data/translations/*.md + site/pdf/<slug>.pdf): the metadata goes to the browser in library.json, the text only into the pages */
const SERMONS = loadSermons(ROOT, DB.lessons.filter(l => l.series === "khutab"), lessonDay, DB.lessons);
state.sermons = SERMONS.meta; state.sermonBody = SERMONS.body;

fs.rmSync(OUT, { recursive: true, force: true });
fs.cpSync(SRC, OUT, { recursive: true, filter: s => !/[\\/]shell\.html$/.test(s) && !/[\\/]data[\\/]media\.json$/.test(s) && !/[\\/]data[\\/]makkah\.json$/.test(s) && !/[\\/]data[\\/]from_videos\.json$/.test(s) });   // the manifest stays out of dist: the merged library below carries the mirrored links
if (process.env.TURNSTILE_SITEKEY) {   // tests only: bake Cloudflare's test site key into the browser copy too, so client-side navigation knows /contact/
  const f = path.join(OUT, "js", "core.js");
  fs.writeFileSync(f, fs.readFileSync(f, "utf8").replace('export const TURNSTILE_SITEKEY = "";', `export const TURNSTILE_SITEKEY = ${JSON.stringify(process.env.TURNSTILE_SITEKEY)};`));
}

const shell = fs.readFileSync(path.join(SRC, "shell.html"), "utf8");
const fill = (tpl, map) => tpl.replace(/\{\{(\w+)\}\}/g, (_, k) => map[k]);   // single pass: page content is never re-scanned for placeholders
const en = () => state.lang === "en";
const PRELOAD = { ar: ["markazi-text-arabic-400-normal", "el-messiri-arabic-700-normal"], en: ["markazi-text-latin-400-normal", "el-messiri-latin-700-normal"] };
const render = p => fill(shell, { LANG: en() ? "en" : "ar", DIR: en() ? "ltr" : "rtl", SKIP: en() ? "Skip to the content" : "تخطَّ إلى المحتوى",
  PRELOAD: PRELOAD[en() ? "en" : "ar"].map(f => `<link rel="preload" href="/fonts/${f}.woff2" as="font" type="font/woff2" crossorigin>`).join("\n"),
  HEAD: headHtml(p), PWA: pwaHead(en() ? "en" : "ar"), TOP: chromeTop(p.nav, p.path), MAIN: p.html, FOOT: footer(), BOTTOM: chromeBottom(p.nav), ROUTE: p.path });
const write = (rel, html) => { const f = path.join(OUT, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, html); };
write("manifest.webmanifest", JSON.stringify(manifest("ar"), null, 1));   // home-screen install (scripts/pwa.mjs)
write("en/manifest.webmanifest", JSON.stringify(manifest("en"), null, 1));
write("data/library.json", JSON.stringify({ ...applyMedia(LIB, MEDIA), translations: state.sermons }));   // the one library file browsers load: all sources merged, mirrored links applied
{ /* CSP: allow audio only from the hosts our own copies live on (MEDIA_BASE of tools/fetch_audio.py) */
  const hosts = [...new Set(Object.values(MEDIA || {}).map(m => { try { const u = new URL(m.url); return u.protocol === "https:" ? u.origin : ""; } catch { return ""; } }).filter(Boolean))].sort();
  const hf = path.join(OUT, "_headers");
  fs.writeFileSync(hf, fs.readFileSync(hf, "utf8").replace(/media-src [^;]*/, ["media-src 'self'", ...hosts].join(" ")));
}

/* routes */
const routes = ["/", "/library/", "/search/"];
if (DB.books.length) routes.push("/books/");
if (state.bio) routes.push("/about/");
routes.push("/announcements/");
if (hasDocs()) routes.push("/tazkiyat/");
if (SCHEDULE.items.length) routes.push("/schedule/");
if (hasContact()) routes.push("/contact/");
for (const s of SECTIONS) if (s.id !== "books" && !isFlat(s.id) && DB.series.some(x => x.sec === s.id)) routes.push(`/section/${s.id}/`);
for (const s of DB.series) routes.push(href.series(s.id));
for (const l of DB.lessons) routes.push(href.lesson(l.id));
routes.push(...routes.map(r => "/en" + r));   // the English edition: the same pages under /en/ (owner 2026-11-28)
if (state.sermons.length) routes.push("/en/sermons/", ...state.sermons.map(x => `/en/sermons/${encodeURIComponent(x.slug)}/`));

const indexable = [];
let bad = 0;
for (const r of routes) {
  const p = resolve(r);
  if (p.status !== 200) { console.error("!! route did not resolve:", r); bad++; continue; }
  write(r.replace(/^\//, "") + "index.html", render(p));
  if (!p.noindex) indexable.push(r);
}
setLang("ar"); write("404.html", render(notFoundPage()));
setLang("en"); write("en/404.html", render(notFoundPage()));   // Cloudflare serves the nearest 404.html: English for /en/…
setLang("ar");

/* sitemap / robots / redirects */
const lastmod = {};   // a lesson: its date; a series: its newest lesson; any other page: the newest lesson on the site
for (const l of DB.lessons) if (/^\d{4}-\d\d-\d\d$/.test(l.date || "")) {
  lastmod[href.lesson(l.id)] = l.date;
  const sr = href.series(l.series); if (!lastmod[sr] || l.date > lastmod[sr]) lastmod[sr] = l.date;
}
for (const r of Object.keys(lastmod)) lastmod["/en" + r] = lastmod[r];
for (const x of state.sermons) if (x.date) lastmod[`/en/sermons/${encodeURIComponent(x.slug)}/`] = x.date;
const newest = Object.values(lastmod).sort().pop() || "";
/* hreflang pairs in the sitemap too: a page and its English twin name each other (only when both are indexed) */
const inMap = new Set(indexable), xl = (l, r) => `<xhtml:link rel="alternate" hreflang="${l}" href="${SITE}${r}"/>`;
const alts = r => { if (r.startsWith("/en/sermons/")) return ""; const o = otherLang(r), ar = r.startsWith("/en") ? o : r, enr = r.startsWith("/en") ? r : o;
  return inMap.has(ar) && inMap.has(enr) ? xl("ar", ar) + xl("en", enr) + xl("x-default", ar) : ""; };
write("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${indexable.map(r => { const d = lastmod[r] || newest; return `  <url><loc>${SITE}${r}</loc>${d ? `<lastmod>${d}</lastmod>` : ""}${alts(r)}</url>`; }).join("\n")}\n</urlset>\n`);
write("robots.txt", `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
const flat = SECTIONS.filter(s => s.id !== "books" && isFlat(s.id) && DB.series.some(x => x.sec === s.id));
const moved = { misc: "lectures" };   // series merged into another (old links keep working)
const redirects = [...flat.map(s => `/section/${s.id}/ ${href.section(s)} 301`),
  ...Object.entries(moved).filter(([a, b]) => !seriesById[a] && seriesById[b]).map(([a, b]) => `${href.series(a)} ${href.series(b)} 301`)];
write("_redirects", [...redirects, ...redirects.map(x => x.replace(/^(\S+) (\S+)/, "/en$1 /en$2"))].join("\n") + "\n");

console.log(`built ${routes.length + 1} pages (${indexable.length} in sitemap) in ${Date.now() - t0} ms -> dist/` + (bad ? `  [${bad} FAILED]` : ""));
process.exit(bad ? 1 : 0);
