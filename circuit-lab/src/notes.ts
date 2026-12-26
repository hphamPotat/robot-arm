/** Sticky notes that lie on top of the circuit. They are not part of it, so they are never simulated or saved. */

type Point = { x: number; y: number };
export type Box = { x: number; y: number; w: number; h: number };
interface Note extends Point { el: HTMLElement; text: HTMLTextAreaElement }

export const NOTE_ICON = `<path d="M-24 -24H24V12L12 24H-24z" fill="#ffe58a"/><path d="M24 12H12V24z" fill="#d9b84a"/><path d="M-16 -12H16M-16 -2H16M-16 8H4" stroke="#7a6420" stroke-width="3" stroke-linecap="round"/>`;

export class Notes {
  private notes: Note[] = [];
  private front = 0;

  /** `toBoard` turns a mouse position into board units (the same units as the drawing). */
  constructor(private layer: HTMLElement, private toBoard: (ev: PointerEvent) => Point) {}

  /** Adds an empty note with its top middle at this point, ready to type in. */
  add(at: Point): void {
    const el = document.createElement("div");
    el.className = "note";
    el.innerHTML = `<div class="note-bar" title="Drag to move"><button type="button" aria-label="Delete note" title="Delete note">✕</button></div><textarea class="note-text" rows="1" aria-label="Sticky note" placeholder="Write a note"></textarea>`;
    const text = el.querySelector("textarea")!, bar = el.querySelector<HTMLElement>(".note-bar")!;
    this.layer.append(el);
    const note: Note = { x: at.x - el.offsetWidth / 2, y: at.y - 10, el, text };
    this.notes.push(note);
    this.move(note);

    const grow = () => {
      text.style.height = "auto";
      text.style.height = `${text.scrollHeight}px`;
    };
    text.addEventListener("input", grow);
    text.addEventListener("keydown", (ev) => {
      if (ev.key !== "Escape") return;
      ev.stopPropagation();
      text.blur();
    });
    el.addEventListener("pointerdown", () => { el.style.zIndex = String(++this.front); });
    el.querySelector("button")!.addEventListener("click", () => {
      el.remove();
      this.notes = this.notes.filter((n) => n !== note);
    });

    let grip: Point | null = null;
    bar.addEventListener("pointerdown", (ev) => {
      if (ev.button || (ev.target as Element).closest("button")) return;
      bar.setPointerCapture(ev.pointerId);
      const p = this.toBoard(ev);
      grip = { x: note.x - p.x, y: note.y - p.y };
    });
    bar.addEventListener("pointermove", (ev) => {
      if (!grip) return;
      const p = this.toBoard(ev);
      note.x = p.x + grip.x;
      note.y = p.y + grip.y;
      this.move(note);
    });
    for (const end of ["pointerup", "pointercancel"]) bar.addEventListener(end, () => { grip = null; });

    el.style.zIndex = String(++this.front);
    grow();
    text.focus({ preventScroll: true });
  }

  clear(): void {
    this.layer.replaceChildren();
    this.notes = [];
  }

  /** Keeps the notes lined up with the drawing when it is moved or zoomed. */
  follow(view: Point & { zoom: number }, width: number, height: number): void {
    this.layer.style.transform = `translate(${width / 2 - view.x * view.zoom}px, ${height / 2 - view.y * view.zoom}px) scale(${view.zoom})`;
  }

  boxes(): Box[] {
    return this.notes.map(({ x, y, el }) => ({ x, y, w: el.offsetWidth, h: el.offsetHeight }));
  }

  /** Every note with something written on it, back to front, for the picture. */
  written(): (Box & { text: string })[] {
    return [...this.notes]
      .sort((a, b) => Number(a.el.style.zIndex) - Number(b.el.style.zIndex))
      .map(({ x, y, el, text }) => ({ x, y, w: el.offsetWidth, h: el.offsetHeight, text: text.value }))
      .filter((n) => n.text.trim());
  }

  private move(note: Note): void {
    note.el.style.left = `${note.x}px`;
    note.el.style.top = `${note.y}px`;
  }
}
