/** Lets the side panels be made wider or narrower by dragging their inner edge. */

const STORE = "circuit-lab-widths";
const MIN = 160;

export function resizable(sides: HTMLElement[]): void {
  const widths: Record<string, number> = {};
  try {
    for (const [id, w] of Object.entries(JSON.parse(localStorage.getItem(STORE) ?? "{}") ?? {})) if (Number.isFinite(w)) widths[id] = w as number;
  } catch { /* Private browsing or a damaged setting: use the normal widths. */ }

  for (const side of sides) {
    const handle = side.querySelector<HTMLElement>(".resizer")!;
    /** Dragging right widens the left panel and narrows the right one. */
    const direction = side.id === "left" ? 1 : -1;
    // The style sheet has the same upper limit, so the mat always keeps some room.
    const max = () => Math.max(MIN, Math.floor(innerWidth * 0.4));
    const show = () => {
      if (widths[side.id]) side.style.setProperty("--width", `${widths[side.id]}px`);
      else side.style.removeProperty("--width");
      handle.setAttribute("aria-valuemin", String(MIN));
      handle.setAttribute("aria-valuemax", String(max()));
      handle.setAttribute("aria-valuenow", String(side.offsetWidth));
    };
    const set = (width: number) => {
      widths[side.id] = Math.round(Math.min(max(), Math.max(MIN, width)));
      show();
    };
    const store = () => { try { localStorage.setItem(STORE, JSON.stringify(widths)); } catch { /* Private browsing. */ } };

    let from: { x: number; width: number } | null = null;
    handle.addEventListener("pointerdown", (ev) => {
      if (ev.button !== 0) return;
      handle.setPointerCapture(ev.pointerId);
      from = { x: ev.clientX, width: side.offsetWidth };
    });
    handle.addEventListener("pointermove", (ev) => {
      if (from) set(from.width + (ev.clientX - from.x) * direction);
    });
    handle.addEventListener("lostpointercapture", () => { from = null; store(); });
    handle.addEventListener("dblclick", () => { delete widths[side.id]; show(); store(); });
    handle.addEventListener("keydown", (ev) => {
      const step = { ArrowLeft: -16, ArrowRight: 16 }[ev.key];
      if (!step) return;
      // Otherwise the arrow would also nudge the selected part.
      ev.stopPropagation();
      ev.preventDefault();
      set(side.offsetWidth + step * direction);
      store();
    });
    show();
  }
}
