/* A small, safe Markdown renderer for the sermon translations (data/translations/*.md). Everything is escaped; only these forms are
   understood: ## / ### / #### headings, paragraphs, "> " quotations with "> -- " for their source line, "- " and "1. " lists, pipe tables,
   "^ " for a note paragraph, *emphasis*, **strong** and [text](https://…) links. Bare quran.com/… and sunnah.com/… references become links. */
import { esc, safeUrl } from "../site/js/core.js";

const LINK = /\[([^\[\]]+)\]\((https:\/\/[^\s()]+)\)/g;
const BARE = /\b((?:quran\.com|sunnah\.com)\/[\w\-:./]*[\w])/g;
const em = t => t.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/(^|[^\\])\*([^*\s][^*]*?)\*/g, "$1<em>$2</em>").replace(/\\\*/g, "*");
const plain = t => em(esc(t)).replace(BARE, u => `<a href="${esc(safeUrl("https://" + u))}" rel="noopener" target="_blank">${u}</a>`);
export function inline(src) {
  let out = "", last = 0;
  for (const m of String(src).matchAll(LINK)) {
    out += plain(src.slice(last, m.index));
    out += `<a href="${esc(safeUrl(m[2]))}" rel="noopener" target="_blank">${em(esc(m[1]))}</a>`;
    last = m.index + m[0].length;
  }
  return out + plain(src.slice(last));
}

export const slugify = t => String(t).toLowerCase().replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "s";

/* -> { html, toc: [{ id, t, level }], words } */
export function render(md) {
  const lines = String(md).replace(/\r/g, "").split("\n"), out = [], toc = [], ids = new Set();
  let i = 0, words = 0;
  const count = t => { words += (t.match(/[A-Za-z0-9']+/g) || []).length; };
  const uid = t => { let id = slugify(t), k = 2; while (ids.has(id)) id = slugify(t) + "-" + k++; ids.add(id); return id; };
  while (i < lines.length) {
    const ln = lines[i];
    if (!ln.trim()) { i++; continue; }
    let m;
    if ((m = /^(#{2,4})\s+(.*)$/.exec(ln))) {
      const lv = m[1].length, id = uid(m[2]); count(m[2]);
      if (lv <= 3) toc.push({ id, t: m[2].replace(LINK, "$1"), level: lv });
      out.push(`<h${lv} id="${id}">${inline(m[2])}</h${lv}>`); i++; continue;
    }
    if (ln.startsWith(">")) {
      const paras = [[]], cites = [];
      while (i < lines.length && lines[i].startsWith(">")) {
        const t = lines[i].replace(/^>\s?/, "");
        if (t.startsWith("-- ")) cites.push(t.slice(3));
        else if (!t.trim()) paras.push([]);
        else paras[paras.length - 1].push(t);
        i++;
      }
      paras.flat().forEach(count); cites.forEach(count);
      out.push(`<blockquote>${paras.filter(p => p.length).map(p => `<p>${inline(p.join(" "))}</p>`).join("")}${cites.map(c => `<footer>${inline(c)}</footer>`).join("")}</blockquote>`);
      continue;
    }
    if (/^(- |\d+\.\s)/.test(ln)) {
      const ordered = /^\d/.test(ln), items = [];
      while (i < lines.length && /^(- |\d+\.\s)/.test(lines[i]) && /^\d/.test(lines[i]) === ordered) { items.push(lines[i].replace(/^(- |\d+\.\s+)/, "")); i++; }
      items.forEach(count);
      out.push(`<${ordered ? "ol" : "ul"}>${items.map(t => `<li>${inline(t)}</li>`).join("")}</${ordered ? "ol" : "ul"}>`);
      continue;
    }
    if (ln.startsWith("|") && /^\|[-| :]+\|\s*$/.test(lines[i + 1] || "")) {
      const cells = r => r.trim().replace(/^\||\|$/g, "").split(/(?<!\\)\|/).map(c => c.trim().replace(/\\\|/g, "|"));
      const head = cells(ln), rows = [];
      i += 2;
      while (i < lines.length && lines[i].startsWith("|")) { rows.push(cells(lines[i])); i++; }
      rows.flat().forEach(count);
      out.push(`<div class="tbl"><table><thead><tr>${head.map(h => `<th scope="col">${inline(h)}</th>`).join("")}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${inline(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`);
      continue;
    }
    const note = ln.startsWith("^ "), buf = [note ? ln.slice(2) : ln]; i++;
    while (i < lines.length && lines[i].trim() && !/^(#{2,4}\s|>|- |\d+\.\s|\||\^ )/.test(lines[i])) buf.push(lines[i++]);
    buf.forEach(count);
    out.push(`<p${note ? ' class="note"' : ""}>${inline(buf.join(" "))}</p>`);
  }
  return { html: out.join("\n"), toc, words };
}

/* "---\nkey: value\n---\nbody" -> { meta, body } */
export function frontMatter(src) {
  const m = /^---\n([\s\S]*?)\n---\n?/.exec(String(src).replace(/\r/g, ""));
  if (!m) return { meta: {}, body: String(src) };
  const meta = {};
  for (const ln of m[1].split("\n")) { const k = /^([a-z_]+):\s*(.*)$/.exec(ln); if (k) meta[k[1]] = k[2].trim(); }
  return { meta, body: String(src).replace(/\r/g, "").slice(m[0].length) };
}
