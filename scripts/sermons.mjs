/* The English translations of the Sheikh's khutab (owner 2026-11-28): data/translations/<slug>.md, each with a front matter
     title: …            the English title          date: 2026-11-20   the Friday it was given (Gregorian)
     summary: …          one or two sentences       lesson: <id>       the Arabic khutba on the site (optional: found by date)
     title_ar: …         the Arabic title, while the khutba's audio is not on the site yet
     kind: lesson        a lesson given after a khutba on the same topic (owner 2026-11-28); default: khutbah
     follows: <slug>     for a lesson: the khutba translation it follows (both pages link each other)
   and its PDF at site/pdf/<slug>.pdf (made by tools/sermon_pdf.mjs from the same file). Used by scripts/build.mjs. */
import fs from "node:fs";
import path from "node:path";
import { render, frontMatter } from "./md.mjs";

export const SLUG = /^[a-z0-9][a-z0-9-]{1,60}$/;
const MAX_PDF = 1_000_000;   // the build refuses a PDF over 1 MB: run it through tools/sermon_pdf.mjs

/* the khutba a translation belongs to: the one named in its front matter, else the khutba given that Friday (posted that day or the next) */
export function matchLesson(meta, khutab, lessonDay) {
  if (meta.lesson) return khutab.some(l => l.id === meta.lesson) ? meta.lesson : "";
  if (!/^\d{4}-\d\d-\d\d$/.test(meta.date || "")) return "";
  const next = new Date(Date.parse(meta.date + "T12:00:00Z") + 864e5).toISOString().slice(0, 10);
  const hit = khutab.filter(l => lessonDay(l) === meta.date).concat(khutab.filter(l => !l.hd && l.date === next));
  return hit.length ? hit[0].id : "";
}

export function loadSermons(root, khutab = [], lessonDay = l => l.date, lessons = khutab) {
  const dir = path.join(root, "data", "translations"), meta = [], body = Object.create(null);
  if (!fs.existsSync(dir)) return { meta, body };
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith(".md")).sort()) {
    const slug = f.slice(0, -3);
    if (!SLUG.test(slug)) throw new Error(`data/translations/${f}: the file name must be a lowercase slug (a-z, 0-9, -)`);
    const { meta: m, body: md } = frontMatter(fs.readFileSync(path.join(dir, f), "utf8"));
    if (!m.title) throw new Error(`data/translations/${f}: no title in the front matter`);
    if (m.date && !/^\d{4}-\d\d-\d\d$/.test(m.date)) throw new Error(`data/translations/${f}: date must be YYYY-MM-DD`);
    const r = render(md), pdf = path.join(root, "site", "pdf", slug + ".pdf");
    let size = 0, pages = 0;
    if (fs.existsSync(pdf)) {
      const b = fs.readFileSync(pdf); size = b.length;
      if (size > MAX_PDF) throw new Error(`site/pdf/${slug}.pdf is ${Math.round(size / 1e3)} KB: over 1 MB, make it again with tools/sermon_pdf.mjs`);
      pages = (b.toString("latin1").match(/\/Type\s*\/Page(?![s\w])/g) || []).length;
    }
    const kind = m.kind === "lesson" ? "lesson" : "khutbah";
    if (m.kind && m.kind !== kind) throw new Error(`data/translations/${f}: kind is "lesson" or left out`);
    if (m.follows && !SLUG.test(m.follows)) throw new Error(`data/translations/${f}: follows must be another translation's slug`);
    // a lesson's recording is matched only by its id (lessons: every lesson on the site), never by date
    const lesson = kind === "lesson" ? (m.lesson && lessons.some(l => l.id === m.lesson) ? m.lesson : "") : matchLesson(m, khutab, lessonDay);
    meta.push({ slug, kind, follows: m.follows || "", title: m.title, title_ar: m.title_ar || "", summary: m.summary || "", date: m.date || "", lesson,
      pdf: size ? `/pdf/${slug}.pdf` : "", size, pages });
    body[slug] = r;
  }
  for (const x of meta) if (x.follows && !meta.some(y => y.slug === x.follows)) throw new Error(`data/translations/${x.slug}.md: follows "${x.follows}", which is not a translation`);
  // newest first; on one day the khutba comes before the lesson given after it
  meta.sort((a, b) => (b.date || "").localeCompare(a.date || "") || (a.kind === "lesson") - (b.kind === "lesson") || a.slug.localeCompare(b.slug));
  return { meta, body };
}
