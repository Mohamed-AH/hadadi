/* Home-screen install (PWA): the web app manifests, the icon set and the iOS head tags, in one place.
   Used by scripts/build.mjs (manifests into dist/, tags into every page) and tools/logo/render_png.mjs (draws the icons and
   the iOS launch screens listed here). Icons come from brand/app-icon*.svg (tools/logo/make_logo.py).
   - iOS reads only the <head>: apple-touch-icon (180 px, opaque: iOS paints transparency black), the title under the icon,
     the status bar (black-translucent: the teak header runs under the clock, see .top in styles.css) and a launch screen,
     which iOS shows only when one matches the device's exact screen size and orientation, hence the list below.
   - Android / desktop read the manifest: "any" icons (rounded, shown as they are) and "maskable" ones (full bleed, the mark
     inside the 80% safe circle, so a circle, squircle or teardrop cut never touches it). */
import { NAME, NAME_EN } from "../site/js/core.js";

export const TEAK = "#3a2a1e";          // --night: the header band, light theme
export const TEAK_DARK = "#0b0805";     // --night in the dark theme (styles.css, Roshan refresh)
export const SHORT = { ar: "الشيخ حدادي", en: "Haddadi" };   // the label under the icon: iOS cuts it after ~12 characters

/* iOS launch screens: [CSS width, CSS height, device pixel ratio] in portrait, current and recent iPhones and iPads.
   iPhones get portrait only (the site opens in portrait); iPads get both orientations. */
export const SPLASH = [
  [440, 956, 3],   // iPhone 16/17 Pro Max
  [420, 912, 3],   // iPhone Air
  [402, 874, 3],   // iPhone 16/17 Pro, 17
  [430, 932, 3],   // iPhone 14 Pro Max, 15 Plus / Pro Max, 16 Plus
  [393, 852, 3],   // iPhone 14 Pro, 15, 15 Pro, 16
  [428, 926, 3],   // iPhone 12/13 Pro Max, 14 Plus
  [390, 844, 3],   // iPhone 12, 13, 14, 16e
  [375, 812, 3],   // iPhone X, XS, 11 Pro, 12/13 mini
  [414, 896, 3],   // iPhone XS Max, 11 Pro Max
  [414, 896, 2],   // iPhone XR, 11
  [414, 736, 3],   // iPhone 6–8 Plus
  [375, 667, 2],   // iPhone 6–8, SE 2nd/3rd
  [320, 568, 2],   // iPhone SE 1st
  [1032, 1376, 2], // iPad Pro 13" (M4)
  [1024, 1366, 2], // iPad Pro 12.9"
  [834, 1210, 2],  // iPad Pro 11" (M4)
  [834, 1194, 2],  // iPad Pro 11"
  [820, 1180, 2],  // iPad 10th gen, iPad Air 11"
  [834, 1112, 2],  // iPad Air 3rd gen, iPad Pro 10.5"
  [810, 1080, 2],  // iPad 7th–9th gen
  [768, 1024, 2],  // iPad mini 5, older iPads
  [744, 1133, 2],  // iPad mini 6/7
].flatMap(([w, h, r]) => (w >= 700 ? [[w, h, r, "portrait"], [w, h, r, "landscape"]] : [[w, h, r, "portrait"]]));
export const splashFile = ([w, h, r, o]) => o === "portrait" ? `${w * r}x${h * r}.png` : `${h * r}x${w * r}.png`;

/* The icons the manifest lists: [file under /icons/, size, purpose, source svg in brand/] */
export const ICONS = [
  ["icon-192.png", 192, "any", "app-icon-rounded.svg"],
  ["icon-512.png", 512, "any", "app-icon-rounded.svg"],
  ["maskable-192.png", 192, "maskable", "app-icon.svg"],
  ["maskable-512.png", 512, "maskable", "app-icon.svg"],
];

export function manifest(lang) {
  const en = lang === "en";
  return {
    id: en ? "/en/" : "/",
    name: en ? NAME_EN : NAME,
    short_name: SHORT[lang],
    description: en ? `The lessons, Friday sermons and lectures of ${NAME_EN} (Jeddah), with English translations of his khutbahs.`
      : `دروس ${NAME} حفظه الله وخطبه ومحاضراته بجدة، للاستماع والتحميل.`,
    lang, dir: en ? "ltr" : "rtl",
    start_url: en ? "/en/" : "/",
    scope: "/",                      // both languages: the language switch stays inside the installed app
    display: "standalone",
    background_color: TEAK, theme_color: TEAK,
    categories: ["education", "books"],
    icons: ICONS.map(([f, s, purpose]) => ({ src: `/icons/${f}`, sizes: `${s}x${s}`, type: "image/png", purpose })),
  };
}

/* The tags for every page's <head> */
export function pwaHead(lang) {
  const en = lang === "en";
  const splash = SPLASH.map(sp => { const [w, h, r, o] = sp;
    return `<link rel="apple-touch-startup-image" href="/splash/${splashFile(sp)}" media="(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${r}) and (orientation: ${o})">`; });
  return [
    `<link rel="manifest" href="${en ? "/en/manifest.webmanifest" : "/manifest.webmanifest"}">`,
    `<meta name="theme-color" content="${TEAK}" media="(prefers-color-scheme: light)">`,
    `<meta name="theme-color" content="${TEAK_DARK}" media="(prefers-color-scheme: dark)">`,
    `<meta name="mobile-web-app-capable" content="yes">`,
    `<meta name="apple-mobile-web-app-capable" content="yes">`,
    `<meta name="apple-mobile-web-app-title" content="${SHORT[lang]}">`,
    `<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">`,
    ...splash,
  ].join("\n");
}
