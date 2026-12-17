#!/usr/bin/env node
/* Renders the logo SVGs in brand/ to PNG (for places that don't take SVG: WhatsApp, Telegram, print shops), the home-screen
   icons (site/apple-touch-icon.png, 180×180 opaque, and site/icons/ for the manifest) and the iOS launch screens (site/splash/,
   the sizes in scripts/pwa.mjs). Dev tool: needs Playwright.
   Usage: python3 tools/logo/make_logo.py && node tools/logo/render_png.mjs */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { chromium } from "playwright";
import { SPLASH, splashFile, ICONS, TEAK } from "../../scripts/pwa.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const BRAND = path.join(ROOT, "brand");
const jobs = [
  ...["logo-gold", "logo-gold-site", "logo-dark-bg", "logo-all-gold", "mark-gold", "mark-brass", "mark-teak"].map(n => [`${n}.svg`, path.join(BRAND, `${n}.png`), 1600]),
  ["icon.svg", path.join(BRAND, "icon-512.png"), 512],
  ["app-icon.svg", path.join(ROOT, "site", "apple-touch-icon.png"), 180],
  ...ICONS.map(([f, size, , src]) => [src, path.join(ROOT, "site", "icons", f), size]),
];
fs.mkdirSync(path.join(ROOT, "site", "icons"), { recursive: true });
const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
for (const [src, out, size] of jobs) {
  const svg = fs.readFileSync(path.join(BRAND, src), "utf8");
  const [, , w, h] = svg.match(/viewBox="([^"]+)"/)[1].split(" ").map(Number);
  const W = w >= h ? size : Math.round(size * w / h), H = w >= h ? Math.round(size * h / w) : size;
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  await page.setContent(`<style>html,body{margin:0;background:transparent}svg{display:block;width:${W}px;height:${H}px}</style>${svg}`);
  await page.screenshot({ path: out, omitBackground: true });
  await page.close();
  console.log("wrote", path.relative(ROOT, out), `${W}×${H}`);
}

/* iOS launch screens: the teak band (flat, as Android draws its own from the manifest; a gradient makes each file ~250 KB)
   with the full logo (mark + name) in the middle */
const SPL = path.join(ROOT, "site", "splash");
fs.rmSync(SPL, { recursive: true, force: true }); fs.mkdirSync(SPL, { recursive: true });
const lockup = fs.readFileSync(path.join(BRAND, "logo-site-dark-bg.svg"), "utf8");
for (const sp of SPLASH) {
  const [w, h, r, o] = sp, W = o === "portrait" ? w : h, H = o === "portrait" ? h : w;
  const logoW = Math.round(Math.min(W, H) * (Math.min(W, H) < 600 ? 0.5 : 0.32));
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: r });
  await page.setContent(`<style>html,body{margin:0;height:100%}body{display:grid;place-items:center;background:${TEAK}}
    svg{display:block;width:${logoW}px;height:auto;margin-bottom:${Math.round(H * 0.04)}px}</style>${lockup}`);
  await page.screenshot({ path: path.join(SPL, splashFile(sp)) });
  await page.close();
}
console.log("wrote", SPLASH.length, "launch screens to site/splash/");
await browser.close();
/* palette PNGs for what phones download (the gradient makes full-colour files 5–20× larger) */
execFileSync("python3", [path.join(ROOT, "tools/logo/shrink_png.py"), path.join(ROOT, "site", "apple-touch-icon.png"),
  ...ICONS.map(([f]) => path.join(ROOT, "site", "icons", f)), ...SPLASH.map(sp => path.join(SPL, splashFile(sp)))], { stdio: "inherit" });
