#!/usr/bin/env node
/* Home-screen install (scripts/pwa.mjs): manifests, icons, iOS tags and launch screens in dist/, and the bar colour following
   the theme switch in a browser. Needs a build in dist/ and `cd dist && python3 -m http.server 8000` for the browser part. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SPLASH, splashFile, ICONS } from "../scripts/pwa.mjs";

const DIST = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../dist");
let fails = 0;
const ok = (c, msg) => { if (!c) { fails++; console.log("FAIL", msg); } };
/* width, height, colour type and whether there is a transparency chunk, read from the PNG itself */
const png = f => { const b = fs.readFileSync(f); ok(b.toString("latin1", 1, 4) === "PNG", `${f} is a PNG`);
  let alpha = false; for (let i = 8; i < b.length;) { const n = b.readUInt32BE(i), t = b.toString("latin1", i + 4, i + 8); if (t === "tRNS") alpha = true; if (t === "IEND") break; i += 12 + n; }
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20), type: b[25], alpha: alpha || b[25] === 4 || b[25] === 6, size: b.length }; };

/* manifests */
for (const [lang, file, start] of [["ar", "manifest.webmanifest", "/"], ["en", "en/manifest.webmanifest", "/en/"]]) {
  const m = JSON.parse(fs.readFileSync(path.join(DIST, file), "utf8"));
  ok(m.lang === lang && m.start_url === start && m.id === start && m.scope === "/" && m.display === "standalone", `${file}: lang, start, scope, display`);
  ok(m.name && m.short_name && m.short_name.length <= 12, `${file}: names (short_name ≤ 12 for the home screen)`);
  ok(/^#[0-9a-f]{6}$/.test(m.theme_color) && /^#[0-9a-f]{6}$/.test(m.background_color), `${file}: colours`);
  for (const p of ["any", "maskable"]) for (const s of ["192x192", "512x512"]) ok(m.icons.some(i => i.purpose === p && i.sizes === s), `${file}: ${p} icon ${s}`);
  for (const i of m.icons) { const f = path.join(DIST, i.src); ok(fs.existsSync(f), `${i.src} exists`);
    if (fs.existsSync(f)) { const d = png(f); ok(`${d.w}x${d.h}` === i.sizes, `${i.src} is ${i.sizes}`); if (i.purpose === "maskable") ok(!d.alpha, `${i.src} is full bleed (no transparency)`); ok(d.size < 80000, `${i.src} under 80 KB`); } }
}
ok(ICONS.length === 4, "four manifest icons");

/* iOS icon: 180 px and opaque (iOS paints transparent pixels black) */
{ const d = png(path.join(DIST, "apple-touch-icon.png")); ok(d.w === 180 && d.h === 180 && !d.alpha, "apple-touch-icon.png is 180×180 and opaque"); }

/* head tags on both languages, on several kinds of page */
const pages = ["index.html", "en/index.html", "library/index.html", "en/library/index.html", "en/sermons/index.html", "404.html"].filter(p => fs.existsSync(path.join(DIST, p)));
ok(pages.length >= 5, "sample pages exist");
for (const p of pages) {
  const h = fs.readFileSync(path.join(DIST, p), "utf8"), en = p.startsWith("en/");
  ok(h.includes(`<link rel="manifest" href="${en ? "/en/manifest.webmanifest" : "/manifest.webmanifest"}">`), `${p}: its language's manifest`);
  ok(h.includes('<link rel="apple-touch-icon" href="/apple-touch-icon.png">'), `${p}: apple-touch-icon`);
  ok(h.includes('<meta name="apple-mobile-web-app-capable" content="yes">') && h.includes('<meta name="mobile-web-app-capable" content="yes">'), `${p}: web-app-capable`);
  ok(h.includes(`<meta name="apple-mobile-web-app-title" content="${en ? "Haddadi" : "الشيخ حدادي"}">`), `${p}: home-screen title`);
  ok(h.includes('<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">'), `${p}: status bar`);
  ok((h.match(/<meta name="theme-color"/g) || []).length === 2 && h.includes('media="(prefers-color-scheme: dark)"'), `${p}: light and dark theme-color`);
  ok((h.match(/apple-touch-startup-image/g) || []).length === SPLASH.length, `${p}: every launch screen`);
}

/* launch screens: each one exists at the exact pixel size its media query asks for */
const home = fs.readFileSync(path.join(DIST, "index.html"), "utf8");
for (const m of home.matchAll(/<link rel="apple-touch-startup-image" href="\/splash\/([^"]+)" media="\(device-width: (\d+)px\) and \(device-height: (\d+)px\) and \(-webkit-device-pixel-ratio: (\d)\) and \(orientation: (\w+)\)">/g)) {
  const [, f, w, h, r, o] = m, d = png(path.join(DIST, "splash", f));
  const W = (o === "portrait" ? +w : +h) * r, H = (o === "portrait" ? +h : +w) * r;
  ok(d.w === W && d.h === H && d.size < 60000, `splash ${f}: ${W}×${H}, under 60 KB`);
}
ok(new Set(SPLASH.map(splashFile)).size === SPLASH.length, "launch screen files are distinct");

/* browser: the bar colour follows the theme button */
try {
  const { chromium } = await import("playwright");
  const b = await chromium.launch();
  for (const scheme of ["light", "dark"]) {
    const p = await b.newPage({ colorScheme: scheme });
    await p.goto("http://localhost:8000/");
    const bars = () => p.$$eval('meta[name="theme-color"]', ms => ms.map(m => m.content).join(","));
    ok(await bars() === "#3a2a1e,#0b0805", `${scheme}: both theme-colors as built`);
    await p.click("#theme");
    ok(await bars() === (scheme === "light" ? "#0b0805,#0b0805" : "#3a2a1e,#3a2a1e"), `${scheme}: bar follows the switched theme`);
    await p.click("#theme");
    ok(await bars() === (scheme === "light" ? "#3a2a1e,#3a2a1e" : "#0b0805,#0b0805"), `${scheme}: and back`);
    const man = await p.evaluate(async () => (await fetch(document.querySelector('link[rel="manifest"]').href)).json());
    ok(man.start_url === "/", `${scheme}: manifest served`);
    await p.close();
  }
  await b.close();
} catch (e) { fails++; console.log("FAIL browser part:", e.message); }

console.log(fails ? `${fails} failed` : "pwa check: all passed");
process.exit(fails ? 1 : 0);
