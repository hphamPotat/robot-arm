/** Turns the circuit and its sticky notes into a PNG, cropped to what is on the mat. */
import type { Notes } from "./notes";

const SVG = "http://www.w3.org/2000/svg", XHTML = "http://www.w3.org/1999/xhtml";
const MARGIN = 30, SHARPNESS = 2, LARGEST = 8000;

/** Gives null when there is nothing to show. */
export async function takePicture(board: SVGSVGElement, notes: Notes): Promise<Blob | null> {
  const written = notes.written();
  const boxes = written.map(({ x, y, w, h }) => ({ x, y, w, h }));
  for (const el of board.querySelectorAll<SVGGElement>(".part, .wire")) {
    const b = el.getBBox(), at = el.transform.baseVal.consolidate()?.matrix;
    boxes.push({ x: b.x + (at?.e ?? 0), y: b.y + (at?.f ?? 0), w: b.width, h: b.height });
  }
  if (!boxes.length) return null;
  const left = Math.min(...boxes.map((b) => b.x)) - MARGIN, top = Math.min(...boxes.map((b) => b.y)) - MARGIN;
  const width = Math.ceil(Math.max(...boxes.map((b) => b.x + b.w)) + MARGIN - left);
  const height = Math.ceil(Math.max(...boxes.map((b) => b.y + b.h)) + MARGIN - top);
  const scale = Math.min(SHARPNESS, LARGEST / Math.max(width, height));

  const copy = board.cloneNode(true) as SVGSVGElement;
  copy.setAttribute("viewBox", `${left} ${top} ${width} ${height}`);
  copy.style.width = `${width * scale}px`;
  copy.style.height = `${height * scale}px`;
  copy.querySelector(".preview")?.remove();
  copy.querySelectorAll(".selected").forEach((el) => el.classList.remove("selected"));
  const grid = copy.querySelector("[data-blank]")!;
  for (const [name, value] of Object.entries({ x: left, y: top, width, height })) grid.setAttribute(name, String(value));

  for (const n of written) {
    const frame = document.createElementNS(SVG, "foreignObject");
    // A little extra room, so the note's shadow is not cut off.
    for (const [name, value] of Object.entries({ x: n.x, y: n.y, width: n.w + 12, height: n.h + 12 })) frame.setAttribute(name, String(value));
    const note = document.createElementNS(XHTML, "div"), bar = document.createElementNS(XHTML, "div"), text = document.createElementNS(XHTML, "div");
    note.setAttribute("class", "note");
    bar.setAttribute("class", "note-bar");
    text.setAttribute("class", "note-text");
    // Pasted text can hold invisible characters that are not allowed inside an SVG.
    text.textContent = n.text.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g, "");
    note.append(bar, text);
    frame.append(note);
    copy.append(frame);
  }

  // The picture is drawn on its own, away from this page, so it has to carry its styles with it.
  const style = document.createElementNS(SVG, "style");
  style.textContent = [...document.styleSheets].flatMap((s) => [...s.cssRules].map((r) => r.cssText)).join("\n");
  copy.prepend(style);

  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`;
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue("--mat");
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  return new Promise((done, fail) => canvas.toBlob((b) => (b ? done(b) : fail(new Error("The picture came out empty."))), "image/png"));
}

export function download(blob: Blob, name: string): void {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}
