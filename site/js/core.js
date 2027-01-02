/* Shared by the browser app and the Node pre-renderer: constants, helpers, data model. No DOM access here. */
import { ICONS, BRANDS } from "./icons.js";

/* Absolute base for link previews (og:image/og:url), canonical links and the sitemap: the site's domain, h-haddadi.com (attached to the
   Worker as a custom domain 2026-11-17, with www.h-haddadi.com). SITE_URL in the build environment overrides it. */
export const SITE = ((typeof process !== "undefined" && process.env && process.env.SITE_URL) || "https://h-haddadi.com").replace(/\/$/, "");
export const NAME = "الشيخ حسن بن علي حدادي";
export const NAME_FULL = `${NAME} حفظه الله`;
export const OFFICIAL_PRE = "الموقع الرسمي لفضيلة الشيخ";   // owner 2026-11-17: «الموقع الرسمي لفضيلة الشيخ حسن بن علي بن حسن حدادي»
export const FULL_NAME = "حسن بن علي بن حسن حدادي";
export const ROLE = "";
export const OFFICIAL_NAME = `${OFFICIAL_PRE} ${FULL_NAME}`;
/* English edition (/en/, owner 2026-11-28): the interface is English, lesson and series titles stay Arabic */
export const NAME_EN = "Sheikh Hasan bin Ali Haddadi";
export const OFFICIAL_NAME_EN = "The Official Website of Sheikh Hasan bin Ali bin Hasan Haddadi";
export const YT_CHANNEL = "https://www.youtube.com/channel/UCiXQI1paZlPXOMco8mwvGZQ";   // «قناة فوائد ودروس الشيخ حسن الحدادي أبو عمار», run by a student under his supervision (owner 2026-11-22)
export const TG_CHANNEL = "https://t.me/h_haddadi7";
export const TG_CHANNEL_2 = "https://t.me/Aqar8";   // lessons are still imported from it; not linked (owner 2026-11-17)
export const WA_GROUP = "https://chat.whatsapp.com/BupKFX5G3236scpMYX05L1";
export const LINKS = [
  { t: "قناة الشيخ على تيليجرام", s: "تيليجرام", en: "The Sheikh's Telegram channel", ens: "Telegram channel", b: "telegram", h: TG_CHANNEL },
  { t: "مجموعة الشيخ على واتساب", s: "واتساب", en: "The Sheikh's WhatsApp group", ens: "WhatsApp group", b: "whatsapp", h: WA_GROUP },
  { t: "قناة الشيخ على يوتيوب", s: "يوتيوب", en: "The Sheikh's YouTube channel", ens: "YouTube channel", b: "youtube", h: YT_CHANNEL },
];
/* «تواصل معنا»: the address the footer button and the drawer link write to. Empty = the button is not shown. */
export const CONTACT_EMAIL = "";   // owner 2026-11-18: no mailto; visitors write through the form on /contact/ instead
/* Cloudflare Turnstile site key (public) for the /contact/ form (worker/contact.js). Empty = no contact page or links yet. */
export const TURNSTILE_SITEKEY = "0x4AAAAAAGIObwODanmL1yD1";   // tests: build with the env var TURNSTILE_SITEKEY (Cloudflare's always-pass test key)
const TS_TEST = typeof process !== "undefined" && process.env && process.env.TURNSTILE_SITEKEY;
export const hasContact = () => !!(TURNSTILE_SITEKEY || TS_TEST);
export const tsKey = () => TURNSTILE_SITEKEY || TS_TEST || "";

/* ───────── Site structure ─────────  Every series belongs to one section (series.sec). Books are their own collection. */
export const SECTIONS = [
  { id: "tafsir",   title: "التفسير",          icon: "book-marked",  desc: "دروس التفسير: مقدمة في أصول التفسير وتفسير قصار السور وغيرهما.", en: "Tafsir", en_desc: "Lessons in Qur'anic exegesis: an introduction to the principles of tafsir, the short surahs and more." },
  { id: "hadith",   title: "الحديث",           icon: "library-big",  desc: "شروح كتب الحديث: الأربعين النووية وعمدة الأحكام وكتاب الإمارة من صحيح مسلم وبهجة قلوب الأبرار.", en: "Hadith", en_desc: "Explanations of hadith books: al-Arba'in al-Nawawiyyah, 'Umdat al-Ahkam, Kitab al-Imarah from Sahih Muslim and Bahjat Qulub al-Abrar." },
  { id: "aqeedah",  title: "العقيدة",          icon: "book-open",    desc: "شروح كتب العقيدة: كتاب التوحيد وسلم الوصول وكشف الشبهات والقواعد الأربع وكتب ابن القيم.", en: "Creed", en_desc: "Explanations of books of creed: Kitab al-Tawhid, Sullam al-Wusul, Kashf al-Shubuhat, al-Qawa'id al-Arba' and works of Ibn al-Qayyim." },
  { id: "fiqh",     title: "الفقه",            icon: "file-text",    desc: "دروس في الفقه: مسائل الحج والعمرة وأحكام الصيام.", en: "Fiqh", en_desc: "Lessons in jurisprudence: the rulings of Hajj and 'Umrah, and of fasting." },
  { id: "sira",     title: "السيرة",           icon: "compass",      desc: "مختصر السيرة النبوية وسيرة الخلفاء الراشدين.", en: "Seerah", en_desc: 'The abridged biography of the Prophet and the lives of the Rightly Guided Caliphs.' },
  { id: "khutab",   title: "الخطب",            icon: "scroll-text",  desc: "خطب الجمعة والعيدين بجامع عبدالله بن عمار بجدة وغيره.", en: "Khutbahs", en_desc: "Friday and Eid sermons at Jami' Abdullah bin 'Ammar in Jeddah and elsewhere." },
  { id: "lectures", title: "المحاضرات",        icon: "mic-vocal",    desc: "محاضرات وكلمات وندوات.", en: "Lectures", en_desc: 'Lectures, talks and seminars.' },
  { id: "tilawa",   title: "التلاوات",         icon: "headphones",   desc: "تلاوات من الصلوات.", en: "Recitations", en_desc: 'Recitations from the prayers.' },
  { id: "duroos",   title: "المرئيات",         icon: "video",        desc: "دروس الشيخ وخطبه ومحاضراته المرئية، من قناة الشيخ على يوتيوب «فوائد ودروس الشيخ حسن الحدادي» وقناة «تسجيلات دروس جدة».", en: "Videos", en_desc: "The Sheikh's lessons, sermons and lectures on video, from his YouTube channel and the Jeddah lessons recordings channel." },
  { id: "books",    title: "الكتب",            icon: "book-open",    desc: "مؤلفات الشيخ للقراءة والتحميل.", en: "Books", en_desc: "The Sheikh's books to read and download." },
];
/* English names of the series for the English edition: shown small under the Arabic title (drafted 2026-11-28, for the team to check) */
export const SERIES_EN = {
  tilawa: "Recitations", khutab: "Friday and Eid Sermons", "usul-tafsir": "Introduction to the Principles of Tafsir", qisar: "Tafsir of the Short Surahs",
  "saadi-hajj": "The Hajj Verses from Tafsir al-Sa'di", tafsir: "Lessons in Tafsir", arbain: "Explanation of al-Arba'in al-Nawawiyyah", umdah: "Explanation of 'Umdat al-Ahkam",
  imara: "Explanation of Kitab al-Imarah from Mukhtasar Sahih Muslim", bahja: "Commentary on Bahjat Qulub al-Abrar", "hadith-course": "Course in Hadith and Its Sciences",
  bukhari: "Commentary on the Book of Fasting from Sahih al-Bukhari", kabair: "Explanation of Kitab al-Kaba'ir", sullam: "Explanation of Sullam al-Wusul",
  kashf: "Explanation of Kashf al-Shubuhat", qawaid: "Explanation of al-Qawa'id al-Arba'", "fadl-islam": "Explanation of Fadl al-Islam",
  haiyya: "Explanation of the Ha'iyyah of Ibn Abi Dawud", "daa-dawa": "Explanation of al-Da' wa al-Dawa' by Ibn al-Qayyim", wabil: "Explanation of al-Wabil al-Sayyib by Ibn al-Qayyim",
  tawhid: "Explanation of Kitab al-Tawhid", hajj: "Explanation of al-Tahqiq wa al-Idah (the rulings of Hajj)", siyam: "Haqiqat al-Siyam by Ibn Taymiyyah",
  khulafa: "Lives of the Rightly Guided Caliphs", ramadan: "Friday Gatherings in Ramadan", sira: "The Abridged Prophetic Biography", lectures: "Lectures and Talks",
  fatawa: "Questions and Answers", "v-daa-dawa": "Explanation of al-Da' wa al-Dawa' by Ibn al-Qayyim", "v-wabil": "Explanation of al-Wabil al-Sayyib by Ibn al-Qayyim",
  "v-kabair": "Explanation of Kitab al-Kaba'ir", "v-sira": "Explanation of Mukhtasar Sirat al-Rasul", "v-fawaid": "Benefits and Clips", "v-khutab": "Friday Sermons",
  "v-lectures": "Lectures, Seminars and Lessons",
};
const UNIT = {};   // numbered-lesson label per series
/* Series covers: a fixed colour per series (COVER) or one from the palette by position. All pass AA with white text. */
export const COVER = {};
export const COVER_PALETTE = ["#1f5f5b", "#8a4a22", "#3a2a1e", "#2f4f6b", "#7a2f26", "#4f5a2a", "#1f6f6a", "#6b4a2f", "#24485a"];   /* Roshan: sea teal, clay, teak … all AA with white text */
export const PAGE = 60;

/* ───────── Data (filled by init) ─────────  lookup tables have no prototype: "__proto__" is not an id */
export const state = { DB: null, bio: null, ann: [], lang: "ar", sermons: [] };
/* The page language: "ar" (the site at the root) or "en" (/en/). resolve() sets it from the path; tr() picks the string for it. */
export const setLang = l => { state.lang = l === "en" ? "en" : "ar"; return state.lang; };
export const isEn = () => state.lang === "en";
export const tr = (ar, en) => state.lang === "en" ? en : ar;
export const secTitle = s => state.lang === "en" && s.en ? s.en : s.title;
export const secDesc = s => state.lang === "en" && s.en_desc ? s.en_desc : s.desc;
export const seriesEn = s => SERIES_EN[s.id] || "";
export const byId = Object.create(null), seriesById = Object.create(null), secById = Object.create(null);

/* Make our own R2 copy (tools/mirror_media.py -> data/media.json) the primary link and keep the original as src_alt / url_alt.
   The build applies this once and writes the merged library to dist/, so browsers never download the (large) manifest. */
export function applyMedia(lib = {}, media = null) {
  const mm = media && typeof media === "object" ? media : null;
  if (!mm) return lib;
  const mine = u => { const m = Object.prototype.hasOwnProperty.call(mm, u) ? mm[u] : null; return m && typeof m.url === "string" && m.url.startsWith("https://") ? m.url : ""; };
  return { ...lib,
    lessons: (lib.lessons || []).map(l => {
      if (l.src) return mine(l.src) ? { ...l, src: mine(l.src), src_alt: l.src } : l;
      const k = l.tg || (l.yt ? "https://youtu.be/" + l.yt : ""), u = k && mine(k); if (!u) return l;   // audio fetched from its Telegram post, or from the video (yt: tools/video_gaps.py), by tools/fetch_audio.py: play ours, keep the post link
      const d = mm[k].duration; return { ...l, src: u, duration: l.duration || (Number.isInteger(d) && d > 0 ? d : 0) };
    }),
    books: (lib.books || []).map(b => ({ ...b, files: b.files.map(f => mine(f.url) ? { ...f, url: mine(f.url), url_alt: f.url } : f) })) };
}

/* Library files that add to library.json (lessons imported from other sources, e.g. data/makkah.json). */
export const mergeLibraries = (...libs) => libs.filter(Boolean).reduce((a, b) => ({ ...a, ...b, series: [...(a.series || []), ...(b.series || [])], lessons: [...(a.lessons || []), ...(b.lessons || [])], books: [...(a.books || []), ...(b.books || [])] }), {});

export function init(cat, lib = {}, bio = null, media = null) {
  lib = applyMedia(lib, media);
  SECTIONS.forEach(s => secById[s.id] = s);
  const DB = {
    series: [...cat.series, ...(lib.series || [])].map(s => ({ ...s, sec: s.sec || "duroos", unit: s.unit || UNIT[s.id] })),
    lessons: [...cat.lessons, ...(lib.lessons || [])].map((l, o) => ({ ...l, kind: l.kind || "video", date: l.date || "", duration: l.duration || 0, o })),
    books: lib.books || [], updated: cat.updated || lib.updated || "",
  };
  DB.series.forEach(s => seriesById[s.id] = s);
  DB.lessons = DB.lessons.filter(l => seriesById[l.series]);
  const when = new Map(DB.lessons.map(l => [l, (l.hd && l.date && hdDay(l.hd, l.date)) || l.date]));   // the day the page shows (the post's own Hijri date wins)
  DB.lessons.sort((a, b) => when.get(b).localeCompare(when.get(a)) || b.date.localeCompare(a.date) || a.o - b.o);   // dated newest-first, undated last
  DB.lessons.forEach(l => byId[l.id] = l);
  DB.series.forEach(s => {   // uniform per-series stats, whatever the source
    const ls = DB.lessons.filter(l => l.series === s.id), ds = ls.map(l => l.date).filter(Boolean).sort();
    s.count = ls.length; s.seconds = ls.every(l => l.duration) ? ls.reduce((a, l) => a + l.duration, 0) : 0; s.first = ds[0] || ""; s.last = ds[ds.length - 1] || "";
  });
  DB.series = DB.series.filter(s => s.count > 0);
  state.DB = DB;
  state.sermons = Array.isArray(lib.translations) ? lib.translations : [];   // English translations of khutab (scripts/build.mjs from data/translations/)
  state.bio = bio && typeof bio === "object" && (bio.summary || (Array.isArray(bio.sections) && bio.sections.length)) ? bio : null;   // optional: supplied by the Sheikh's team
  return DB;
}

/* ───────── Helpers ───────── */
export const brand = (n, s = 20) => `<svg class="ic brand-${n}" width="${s}" height="${s}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="${BRANDS[n] || ""}"/></svg>`;
export const ic = (n, s = 20, cls = "") => `<svg class="ic ${cls}" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${ICONS[n] || ""}</svg>`;
export const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
// Arabic-insensitive search: drop tashkeel/tatweel, unify alef/ya/ta-marbuta, Arabic digits -> latin
export const norm = s => String(s || "").toLowerCase()
  .replace(/[ً-ٰٟـ]/g, "")
  .replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه")
  .replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d));
const nf = new Intl.NumberFormat("ar-EG", { useGrouping: false });
export const fmtNum = n => state.lang === "en" ? String(n) : nf.format(n);
export const arNum = n => nf.format(n);   // inside Arabic titles («الدرس ٣»), whatever the page language
// Dates are shown in the Hijri (Umm al-Qura) calendar only. Input: YYYY-MM-DD.
/* a Hijri y-m-d (Umm al-Qura) -> the Gregorian YYYY-MM-DD near the posting day; "" if none within two months */
const HPARTS = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", { day: "numeric", month: "numeric", year: "numeric", timeZone: "UTC" });
function hdDay(hd, near) {
  const [y, m, d] = String(hd).split("-").map(Number), t0 = Date.parse(near + "T12:00:00Z");
  if (!d || isNaN(t0)) return "";
  for (let k = 0; k <= 400; k++) for (const sg of k ? [-1, 1] : [1]) {
    const t = new Date(t0 + sg * k * 864e5), p = {};
    for (const x of HPARTS.formatToParts(t)) if (x.type === "year" || x.type === "month" || x.type === "day") p[x.type] = parseInt(x.value, 10);
    if (p.year === y && p.month === m && p.day === d) return t.toISOString().slice(0, 10);
  }
  return "";
}
export const lessonDay = l => (l.hd && l.date && hdDay(l.hd, l.date)) || l.date || "";   // the day a lesson was given, as the page shows it
const HIJRI = "ar-SA-u-ca-islamic-umalqura-nu-arab";
const hijriFull = new Intl.DateTimeFormat(HIJRI, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const hijriYear = new Intl.DateTimeFormat(HIJRI, { year: "numeric", timeZone: "UTC" });
const at = d => new Date(d + "T12:00:00Z");
const HM_EN = ["Muharram", "Safar", "Rabi' al-Awwal", "Rabi' al-Akhir", "Jumada al-Ula", "Jumada al-Akhirah", "Rajab", "Sha'ban", "Ramadan", "Shawwal", "Dhu al-Qa'dah", "Dhu al-Hijjah"];
const fmtHijriEn = (y, m, d) => [d || "", m ? HM_EN[m - 1] : "", y, "AH"].filter(Boolean).join(" ");
export const hijriParts = d => { const p = {}; for (const x of HPARTS.formatToParts(at(d))) if (x.type === "year" || x.type === "month" || x.type === "day") p[x.type] = parseInt(x.value, 10); return p; };
export const fmtDate = d => !d ? "" : state.lang === "en" ? (p => fmtHijriEn(p.year, p.month, p.day))(hijriParts(d)) : hijriFull.format(at(d));
const GREG_EN = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
export const fmtGreg = d => d ? GREG_EN.format(at(d)) : "";   // English pages give the Gregorian day too (sermon translations)
const HM = ["محرم", "صفر", "ربيع الأول", "ربيع الآخر", "جمادى الأولى", "جمادى الآخرة", "رجب", "شعبان", "رمضان", "شوال", "ذو القعدة", "ذو الحجة"];
// `hd` = Hijri date taken from the source ("1433-3-2", "1427-3" or just "1426"); otherwise convert the Gregorian `date`.
const fmtHijri = hd => { const [y, m, d] = hd.split("-").map(Number); return state.lang === "en" ? fmtHijriEn(y, m, d) : [d ? fmtNum(d) : "", m ? HM[m - 1] : "", fmtNum(y), "هـ"].filter(Boolean).join(" "); };
export const rawDate = l => l.hd ? fmtHijri(l.hd) : l.date ? fmtDate(l.date) : "";
// a video from the Sheikh's own YouTube channel has no date in its title: its date is the upload day, so it says so
export const ldate = l => { const d = rawDate(l); return d && l.posted ? tr("نُشر ", "Posted ") + d : d; };
export const fmtYear = d => d ? hijriYear.format(at(d)).replace(/\s*هـ$/, "") : "";
export const dur = s => { if (!s) return ""; const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60;
  const t = (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(x).padStart(2, "0"); return state.lang === "en" ? t : dg(t); };   // Arabic-Indic digits like every other number on the Arabic site
export const isoDur = s => s ? `PT${Math.floor(s / 3600)}H${Math.floor(s % 3600 / 60)}M${s % 60}S` : "";
/* Arabic number agreement: ١ درس واحد، ٢ درسان، ٣–١٠ دروس، ١١–٩٩ درسًا، ١٠٠ درس، ١٠٣ دروس، ١١١ درسًا … */
export const NOUNS = { lesson: ["درس", "درسان", "دروس", "درسًا", "درس واحد"], series: ["سلسلة", "سلسلتان", "سلاسل", "سلسلة", "سلسلة واحدة"],
  hour: ["ساعة", "ساعتان", "ساعات", "ساعة", "ساعة واحدة"], book: ["كتاب", "كتابان", "كتب", "كتابًا", "كتاب واحد"], item: ["مادة", "مادتان", "مواد", "مادة", "مادة واحدة"],
  result: ["نتيجة", "نتيجتان", "نتائج", "نتيجة", "نتيجة واحدة"],
  khutba: ["خطبة", "خطبتان", "خطب", "خطبة", "خطبة واحدة"], lecture: ["محاضرة", "محاضرتان", "محاضرات", "محاضرة", "محاضرة واحدة"],
  tilawa: ["تلاوة", "تلاوتان", "تلاوات", "تلاوة", "تلاوة واحدة"] };
/* what a series' items are called when counted (owner 2026-11-17: «١٧٤ خطبة», «٧٣ محاضرة», not «درسًا») */
const ITEM = { khutab: "khutba", lectures: "lecture", tilawa: "tilawa", "v-khutab": "khutba", "v-lectures": "item", "v-fawaid": "item" };
export const itemKind = sid => ITEM[sid] || "lesson";
const NOUNS_EN = { lesson: ["lesson", "lessons"], series: ["series", "series"], hour: ["hour", "hours"], book: ["book", "books"], item: ["item", "items"], result: ["result", "results"],
  khutba: ["sermon", "sermons"], lecture: ["lecture", "lectures"], tilawa: ["recitation", "recitations"] };
export const count = (n, kind) => {
  if (state.lang === "en") { const [one, many] = NOUNS_EN[kind]; return `${n} ${n === 1 ? one : many}`; }
  const [one, two, few, many, single] = NOUNS[kind], r = n % 100;
  if (n === 1) return single;
  if (n === 2) return two;
  if (r >= 3 && r <= 10) return `${fmtNum(n)} ${few}`;
  if (r >= 11) return `${fmtNum(n)} ${many}`;
  return `${fmtNum(n)} ${one}`;   // 0, 100, 101, 102, 200 …
};
export const hours = s => { const h = Math.round(s / 3600); return h ? count(h, "hour") : ""; };
export const dg = s => String(s ?? "").replace(/\d/g, d => "٠١٢٣٤٥٦٧٨٩"[d]);   // Arabic-Indic digits for titles from any source

/* ───────── Input sanitising ─────────  Everything that comes from the user (search boxes, URL) or from data files goes through these. */
export const MAXQ = 100, MAXTOKENS = 8;
// strip invisible/bidi-control characters (RLO tricks etc.) and control chars; keep ZWNJ/ZWJ used in Persian/Urdu
export const cleanQuery = s => String(s ?? "").normalize("NFC")
  .replace(/[­؜​‎‏‪-‮⁠-⁯﻿]/g, "")
  .replace(/[\u0000-\u001F\u007F-\u009F]/g, " ").replace(/\s+/g, " ").trim()
  .slice(0, MAXQ).split(" ").slice(0, MAXTOKENS).join(" ");
export const safeDecode = s => { try { return decodeURIComponent(s); } catch { return ""; } };   // malformed %-sequences must not crash routing
export const oneOf = (v, allowed, dflt = "") => allowed.includes(v) ? v : dflt;                   // whitelist URL parameters
export const safeUrl = u => { try { const x = new URL(String(u)); return x.protocol === "https:" ? x.href : "#"; } catch { return "#"; } };   // https only: no javascript:/data:
export const safeFile = f => /^[a-z0-9-]{3,60}$/.test(String(f || "")) ? String(f) : "";   // a video hosted here: /videos/<file>-wide.mp4, -tall.mp4 (data/youtube.json)
export const safeYt = id => /^[\w-]{11}$/.test(String(id)) ? String(id) : "";                       // YouTube ids are exactly 11 chars
export const safeLang = l => /^[a-z]{2,3}$/.test(String(l)) ? String(l) : "";
export const jsonLd = o => JSON.stringify(o).replace(/</g, "\\u003c");                              // safe inside <script type="application/ld+json">

/* ───────── Model helpers ───────── */
export const asVideo = l => l.kind === "audio" && !l.src && !l.tg && !!l.yt;   // an audio-series gap shown with its video until the audio is hosted (tools/video_gaps.py)
export const kindIcon = l => l.kind === "audio" && !asVideo(l) ? "headphones" : "video";
export const useLabel = l => l.kind === "video" && l.n != null && l.series !== "misc";   // YouTube titles are long; show "المجلس N" instead
export const label = l => `${seriesById[l.series].unit || "الدرس"} ${arNum(l.n)}`;
export const mainTitle = (l, withBook = true) => useLabel(l) ? `${label(l)}${withBook && l.section ? " — " + l.section : ""}` : dg(l.title);
export const fullTitle = l => { const s = seriesById[l.series]; return useLabel(l) ? `${label(l)} — ${s.title}` : s.ordered ? `${dg(l.title)} — ${s.title}` : dg(l.title); };
export const secOfSeries = s => secById[s.sec] || secById.duroos;
export const secOfLesson = l => secOfSeries(seriesById[l.series]);
export const seriesOrder = (a, b) => (a.n ?? 1e9) - (b.n ?? 1e9) || (a.o - b.o);
export const lang = () => "";
export const thumb = id => `https://i.ytimg.com/vi/${safeYt(id)}/mqdefault.jpg`;
/* the site's mark: a roshan (carved window) arch with its lattice, after the old houses of Jeddah's Al-Balad */
/* the big carved roshan window behind the home hero (decorative) */
export const ROSHAN = `<svg viewBox="0 0 300 560" preserveAspectRatio="xMidYMax meet" aria-hidden="true" focusable="false"><defs><pattern id="rl" width="18" height="18" patternUnits="userSpaceOnUse"><path d="M0 0L18 18M18 0L0 18M9 0L0 9L9 18L18 9Z" fill="none" stroke="currentColor" stroke-width="1.1"/><circle cx="9" cy="9" r="1.6" fill="currentColor"/></pattern><clipPath id="ra"><path d="M58 330V176a92 92 0 0 1 184 0v154z"/></clipPath></defs><g fill="none" stroke="currentColor" stroke-linejoin="round"><path d="M14 40h272M22 28h256M30 16h240" stroke-width="2"/><path d="M36 40v-12" stroke-width="1.4"/><path d="M56 40v-12" stroke-width="1.4"/><path d="M76 40v-12" stroke-width="1.4"/><path d="M96 40v-12" stroke-width="1.4"/><path d="M116 40v-12" stroke-width="1.4"/><path d="M136 40v-12" stroke-width="1.4"/><path d="M156 40v-12" stroke-width="1.4"/><path d="M176 40v-12" stroke-width="1.4"/><path d="M196 40v-12" stroke-width="1.4"/><path d="M216 40v-12" stroke-width="1.4"/><path d="M236 40v-12" stroke-width="1.4"/><path d="M256 40v-12" stroke-width="1.4"/><path d="M40 548V172a110 110 0 0 1 220 0v376z" stroke-width="3"/><path d="M50 548V174a100 100 0 0 1 200 0v374" stroke-width="1.4"/><rect x="58" y="60" width="184" height="270" fill="url(#rl)" clip-path="url(#ra)" stroke="none" opacity=".9"/><path d="M58 330V176a92 92 0 0 1 184 0v154z" stroke-width="2"/><path d="M150 84v246M58 250h184" stroke-width="2"/><path d="M46 338h208M46 352h208" stroke-width="2.4"/><path d="M58 362h184v158H58zM119 362v158M181 362v158" stroke-width="1.8"/><g stroke-width="1" opacity=".8"><path d="M58 372h184"/><path d="M58 384h184"/><path d="M58 396h184"/><path d="M58 408h184"/><path d="M58 420h184"/><path d="M58 432h184"/><path d="M58 444h184"/><path d="M58 456h184"/><path d="M58 468h184"/><path d="M58 480h184"/><path d="M58 492h184"/><path d="M58 504h184"/></g><path d="M30 548h240M24 556h252" stroke-width="2.4"/><path d="M70 556c0 0 4-20 20-22M230 556c0 0-4-20-20-22M150 556c0 0 0-16 0-16" stroke-width="1.6"/><circle cx="150" cy="150" r="14" stroke-width="1.6"/><circle cx="150" cy="150" r="5" fill="currentColor" stroke="none"/></g></svg>`;
/* The Sheikh's logo mark (arch over an open book), redrawn 2026-11-22 from the team's artwork: option B, see tools/logo/make_logo.py (which writes brand/ and favicon.svg). Header and footer. */
export const LOGO = `<svg aria-hidden="true" focusable="false" viewBox="-122 -13 244 340"><g fill="none" stroke="currentColor" stroke-width="11" stroke-linejoin="miter" stroke-miterlimit="8"><path d="M-93 224.7V100A64 64 0 0 1 -66.53 48.16L0 0L66.53 48.16A64 64 0 0 1 93 100V224.7"/><path d="M-111 220L-65 232V100A36 36 0 0 1 -50.11 70.84L0 34.57L50.11 70.84A36 36 0 0 1 65 100V232L111 220V297Q46.62 299 0 314Q-46.62 299 -111 297Z"/><path d="M-47 228V100A18 18 0 0 1 -39.55 85.42L0 56.79L39.55 85.42A18 18 0 0 1 47 100V228Q21.15 238 0 258Q-21.15 238 -47 228Z"/><path d="M-96 242Q-43.2 240 0 287Q43.2 240 96 242V281Q43.2 284 0 305Q-43.2 284 -96 281Z"/></g></svg>`;
export const STAR = `<svg viewBox="0 0 40 40" aria-hidden="true" focusable="false"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M10 35V17a10 10 0 0 1 20 0v18z"/><path d="M10 23h20M20 7v28M14 29l6-6 6 6M14 23l6 6 6-6" stroke-width="1.4"/></g></svg>`;

export function match(l, q) {
  if (!q) return true;
  const s = seriesById[l.series];
  const hay = l._h || (l._h = norm(`${l.title} ${s.title} ${secOfSeries(s).title} ${SERIES_EN[s.id] || ""} ${secOfSeries(s).en || ""} ${l.section || ""} ${l.n != null ? "المجلس الدرس " + l.n : ""} ${fmtYear(l.date)}`));
  return norm(q).split(/\s+/).filter(Boolean).every(t => hay.includes(t));
}

const seriesIn = id => state.DB.series.filter(s => s.sec === id);
export const sectionCount = id => id === "books" ? state.DB.books.length : state.DB.lessons.filter(l => secOfLesson(l).id === id).length;
export const visible = () => SECTIONS.filter(s => sectionCount(s.id) > 0);
export const isFlat = secId => seriesIn(secId).length === 1;   // a section with one series has no page of its own: it links to that series

/* ───────── URLs (real paths, root-relative) ───────── */
const L = () => state.lang === "en" ? "/en" : "";   // English pages live under /en/
export const href = {
  schedule: () => L() + "/schedule/", home: () => L() + "/", library: () => L() + "/library/", books: () => L() + "/books/", about: () => L() + "/about/", announcements: () => L() + "/announcements/", documents: () => L() + "/tazkiyat/", contact: () => L() + "/contact/",
  series: id => `${L()}/series/${encodeURIComponent(id)}/`,
  lesson: id => `${L()}/lesson/${encodeURIComponent(id)}/`,
  search: (qs = "") => L() + "/search/" + qs,
  section: sec => sec.id === "books" ? L() + "/books/" : isFlat(sec.id) ? href.series(seriesIn(sec.id)[0].id) : `${L()}/section/${encodeURIComponent(sec.id)}/`,
  sermons: () => "/en/sermons/", sermon: slug => `/en/sermons/${encodeURIComponent(slug)}/`,
};
/* the same page in the other language: /lesson/x/ <-> /en/lesson/x/ (the sermon translations are English only: their Arabic side is /) */
export const otherLang = path => /^\/en(\/|$)/.test(path) ? (/^\/en\/sermons\//.test(path) ? "/" : path.replace(/^\/en/, "") || "/") : "/en" + path;
export const sermonFor = id => state.sermons.find(x => x.lesson === id) || null;   // the English translation of a khutba, if there is one
export { seriesIn };

/* The weekly lesson schedule, typed from the channel's «🗓️ يوم …» reminders (Nov 2026); update it when they change. day: 0 = Saturday …
   6 = Friday, -1 = daily; series: the series on the site (none yet for a new book); match: picks one mosque's lessons inside a series. */
export const SCHEDULE = {
  title: "دروس الشيخ الأسبوعية بمحافظة جدة", year: "١٤٤٨هـ", from: "تذكيرات قناة الشيخ على تيليجرام",
  title_en: "The Sheikh's weekly lessons in Jeddah", year_en: "1448 AH", from_en: "the reminders on the Sheikh's Telegram channel",
  items: [
    { book: "كتاب التوحيد", series: "tawhid", day: 1, when: "الأحد", time: "من أذان العشاء إلى بعد الصلاة", when_en: "Sunday", time_en: "From the 'Isha adhan until after the prayer", mosque: "جامع عبدالله بن عمار", area: "الأندلس" },
    { book: "فضل الإسلام", series: "fadl-islam", day: 2, when: "الاثنين", time: "بعد العشاء", when_en: "Monday", time_en: "After 'Isha", mosque: "مسجد الشيخ محمد بن عثيمين", area: "الربوة" },
    { book: "مختصر سيرة الرسول صلى الله عليه وسلم", series: "sira", day: 3, when: "الثلاثاء", time: "بعد العشاء", when_en: "Tuesday", time_en: "After 'Isha", mosque: "جامع الملك فهد", area: "الشرفية" },
    { book: "كتاب الكبائر للإمام محمد بن عبدالوهاب", series: "kabair", day: 4, when: "الأربعاء", time: "بعد المغرب", when_en: "Wednesday", time_en: "After Maghrib", mosque: "جامع أسامة بن زيد", area: "الوزيرية" },
    { book: "سلم الوصول إلى علم الأصول", series: "sullam", day: 4, when: "الأربعاء", time: "بعد العشاء", when_en: "Wednesday", time_en: "After 'Isha", mosque: "جامع طيبة", area: "الوزيرية" },
    { book: "الوابل الصيب لابن القيم", series: "wabil", day: 5, when: "الخميس", time: "بعد المغرب", when_en: "Thursday", time_en: "After Maghrib", mosque: "جامع البيان", area: "الصفا" },
    { book: "خطبة الجمعة", series: "khutab", day: 6, when: "الجمعة", time: "صلاة الجمعة", when_en: "Friday", time_en: "The Friday prayer", mosque: "جامع عبدالله بن عمار", area: "الأندلس" },
    { book: "الداء والدواء لابن القيم", series: "daa-dawa", day: 6, when: "الجمعة", time: "بعد صلاة الجمعة", when_en: "Friday", time_en: "After the Friday prayer", mosque: "جامع عبدالله بن عمار", area: "الأندلس" },
  ],
};

/* Recommendation letters and written advice (none yet: add them here, with their files in site/docs/, when the Sheikh's side sends them). */
export const DOCS = { tazkiyat: [], wasaya: [] };

/* Announcement posters (site/data/announcements.json, written by tools/announce_bot.mjs). Only well-formed entries whose
   end date has not passed (Riyadh date) are kept, in the file's order (the bot moves them), drafts left out; the image must be
   one of ours under /ann/. */
export const todayRiyadh = (now = new Date()) => new Date(now.getTime() + 3 * 3600e3).toISOString().slice(0, 10);
export function setAnnouncements(list, day = todayRiyadh()) {
  state.ann = (Array.isArray(list) ? list : []).filter(a => a && typeof a.title === "string" && /^\/ann\/[0-9a-f]{16}\.(jpg|png|webp)$/.test(a.image)
    && a.draft !== true && (!a.until || (/^\d{4}-\d\d-\d\d$/.test(a.until) && a.until >= day)))   // in the file's order (set in the bot)
    .map(a => ({ id: String(a.id || "").replace(/[^0-9a-f]/g, "").slice(0, 16), title: a.title.slice(0, 160), image: a.image, until: a.until || "", pin: a.pin === true,
      thumb: a.image.replace(/^\/ann\/(\w+)\.\w+$/, "/ann/thumb/$1.webp"), w: Number.isInteger(a.w) && a.w > 0 ? a.w : 1131, h: Number.isInteger(a.h) && a.h > 0 ? a.h : 1600 }));
  return state.ann;
}

/* old hash URLs (#/watch/ID …) -> new paths, used to keep shared links alive */
export function hashToPath(hash) {
  const [path, qs] = String(hash).replace(/^#/, "").split("?");
  const [, a, b0] = path.split("/"), b = b0 ? safeDecode(b0).slice(0, 80) : "";
  if (!a) return "/";
  if (a === "series" && b) return href.series(b);
  if (a === "watch" && b) return href.lesson(b);
  if (a === "section" && b) return secById[b] ? href.section(secById[b]) : "/library/";
  if (a === "books" || a === "library") return `/${a}/`;
  if (a === "search" || a === "lessons") return "/search/" + (qs ? "?" + qs : "");
  return "/";
}
