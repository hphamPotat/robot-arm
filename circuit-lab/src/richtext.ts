/**
 * Bold, italic and bullet points in descriptions. They are stored as plain text with Markdown marks:
 * **bold**, *italic* and lines starting with "- ".
 */

export type Inline = string | { tag: "b" | "i"; children: Inline[] };
export type Block = { tag: "p"; children: Inline[] } | { tag: "ul"; items: Inline[][] };

const BOLD = String.raw`\*\*(?=\S)(.+?)(?<=\S)\*\*(?!\*)`;
// Stars touching letters or numbers on the outside are left alone, so P = V*I*2 stays as typed.
const ITALIC = String.raw`(?<![\p{L}\p{N}*])\*(?=\S)((?:\*\*[^*]+\*\*|[^*])+?)(?<=\S)\*(?![\p{L}\p{N}*])`;
const BULLET = /^\s*- +(?=\S)/;

export function parseInline(text: string): Inline[] {
  const out: Inline[] = [];
  let at = 0;
  for (const m of text.matchAll(new RegExp(`${BOLD}|${ITALIC}`, "gu"))) {
    if (m.index > at) out.push(text.slice(at, m.index));
    out.push({ tag: m[1] ? "b" : "i", children: parseInline(m[1] ?? m[2]) });
    at = m.index + m[0].length;
  }
  if (at < text.length) out.push(text.slice(at));
  return out;
}

export function parse(text: string): Block[] {
  const blocks: Block[] = [];
  let plain: string[] = [];
  const flush = () => {
    // Blank lines next to a list are dropped, because the list has its own spacing.
    while (plain.length && !plain[0].trim()) plain.shift();
    while (plain.length && !plain[plain.length - 1].trim()) plain.pop();
    if (plain.length) blocks.push({ tag: "p", children: plain.flatMap((l, i) => [...(i ? ["\n"] : []), ...parseInline(l)]) });
    plain = [];
  };
  for (const line of text.split("\n")) {
    if (!BULLET.test(line)) { plain.push(line); continue; }
    flush();
    const item = parseInline(line.replace(BULLET, "")), last = blocks[blocks.length - 1];
    if (last?.tag === "ul") last.items.push(item);
    else blocks.push({ tag: "ul", items: [item] });
  }
  flush();
  return blocks;
}

/** Builds page elements from text nodes, so anything typed is shown and never run as page code. */
export function show(box: HTMLElement, text: string): void {
  const nodes = (list: Inline[]): (Node | string)[] => list.map((x) => (typeof x === "string" ? x : element(x.tag, nodes(x.children))));
  const element = (tag: string, children: (Node | string)[]) => {
    const el = document.createElement(tag);
    el.append(...children);
    return el;
  };
  box.replaceChildren(...parse(text).map((b) => element(b.tag, b.tag === "p" ? nodes(b.children) : b.items.map((i) => element("li", nodes(i))))));
}

/** A replacement for part of the text, and what to select afterwards. */
export interface Edit { from: number; to: number; text: string; start: number; end: number }
export type Style = "bold" | "italic" | "bullets";

function toggleMark(core: string, mark: "**" | "*"): string {
  const n = mark.length;
  const lead = core.match(/^\**/)![0].length, trail = core.match(/\**$/)![0].length;
  const stars = lead === core.length ? lead / 2 : Math.min(lead, trail);
  const inner = core.slice(n, core.length - n);
  const has = n === 2 ? stars >= 2 && !inner.includes("**") : stars % 2 === 1 && !/(?<!\*)\*(?!\*)/.test(inner.replace(/^\*\*|\*\*$/g, ""));
  if (has) return inner;
  // Marks of the same kind inside the selection would end the new one early.
  return mark + core.replace(new RegExp(n === 2 ? BOLD : ITALIC, "gu"), "$1") + mark;
}

/** Adds the style to the selection, or takes it away if it is already there. */
export function restyle(text: string, start: number, end: number, style: Style): Edit {
  if (style === "bullets") {
    const from = text.lastIndexOf("\n", start - 1) + 1;
    // A selection ending at the very start of a line does not include that line.
    const last = end > start && text[end - 1] === "\n" ? end - 1 : end;
    const to = text.indexOf("\n", last) < 0 ? text.length : text.indexOf("\n", last);
    const lines = text.slice(from, to).split("\n");
    const used = lines.filter((l) => l.trim());
    const off = used.length > 0 && used.every((l) => /^\s*- /.test(l));
    const out = lines.map((l) => (off ? l.replace(/^\s*- +/, "") : (l.trim() || lines.length === 1) && !/^\s*- /.test(l) ? `- ${l}` : l)).join("\n");
    const caret = Math.max(from, start + out.length - (to - from));
    return { from, to, text: out, start: start === end ? caret : from, end: start === end ? caret : from + out.length };
  }
  const mark = style === "bold" ? "**" : "*";
  const word = /[\p{L}\p{N}]/u;
  while (start < end && /\s/.test(text[start])) start++;
  while (end > start && /\s/.test(text[end - 1])) end--;
  // Take in the whole word, then any marks already around it.
  if (word.test(text[start] ?? "") || start === end) while (start > 0 && word.test(text[start - 1])) start--;
  if (word.test(text[end - 1] ?? "")) while (end < text.length && word.test(text[end])) end++;
  while (text[start - 1] === "*" && text[end] === "*") { start--; end++; }
  if (start === end) return { from: start, to: end, text: mark + mark, start: start + mark.length, end: start + mark.length };
  // Marks only work within one line, so each line gets its own.
  const out = text.slice(start, end).split("\n").map((line) => {
    const [, before, core, after] = line.match(/^(\s*(?:- +)?)(.*?)(\s*)$/)!;
    return core ? before + toggleMark(core, mark) + after : line;
  }).join("\n");
  return { from: start, to: end, text: out, start, end: start + out.length };
}

/** What Enter does inside a list: start the next bullet, or end the list on an empty one. Null outside a list. */
export function nextBullet(text: string, at: number): Edit | null {
  const from = text.lastIndexOf("\n", at - 1) + 1;
  const line = text.slice(from, at);
  const bullet = line.match(/^\s*- +/)?.[0];
  if (!bullet) return null;
  const rest = text.slice(at).split("\n")[0];
  if (line === bullet && !rest.trim()) return { from, to: at, text: "", start: from, end: from };
  const next = at + 1 + bullet.length;
  return { from: at, to: at, text: `\n${bullet}`, start: next, end: next };
}

/** Connects the formatting buttons, Ctrl+B, Ctrl+I and Enter to a text box. */
export function formatting(box: HTMLTextAreaElement, buttons: HTMLElement, tooLong: () => void): void {
  const apply = (e: Edit) => {
    if (box.value.length - (e.to - e.from) + e.text.length > box.maxLength) return tooLong();
    box.focus();
    box.setSelectionRange(e.from, e.to);
    // Old, but the only way to change the text and keep the browser's own Ctrl+Z working.
    if (e.text) document.execCommand("insertText", false, e.text);
    else if (e.to > e.from) document.execCommand("delete");
    box.setSelectionRange(e.start, e.end);
  };
  const style = (s: Style) => apply(restyle(box.value, box.selectionStart, box.selectionEnd, s));
  buttons.addEventListener("click", (ev) => {
    const s = (ev.target as Element).closest<HTMLElement>("[data-style]")?.dataset.style;
    if (s) style(s as Style);
  });
  box.addEventListener("keydown", (ev) => {
    if (ev.isComposing) return;
    const key = ev.key.toLowerCase();
    if ((ev.ctrlKey || ev.metaKey) && !ev.shiftKey && !ev.altKey && (key === "b" || key === "i")) {
      ev.preventDefault();
      style(key === "b" ? "bold" : "italic");
    } else if (key === "enter" && !ev.ctrlKey && !ev.metaKey && !ev.shiftKey && box.selectionStart === box.selectionEnd) {
      const e = nextBullet(box.value, box.selectionStart);
      if (e) { ev.preventDefault(); apply(e); }
    }
  });
}
