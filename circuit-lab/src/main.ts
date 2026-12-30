import "./style.css";
import { drawPart, GRID, pathData, routeAll, routeBetween, symbol, wireColors } from "./draw";
import { Effects } from "./effects";
import { example, EXAMPLES, type NamedCircuit } from "./examples";
import { format, LED_VOLTS, PARTS, pinPosition, type Circuit, type Part, type PartType, type PinRef, type Wire } from "./parts";
import { copyGroup, inBox, placeGroup } from "./group";
import { NOTE_ICON, Notes } from "./notes";
import { download, takePicture } from "./picture";
import { resizable } from "./resize";
import { formatting, show as showText } from "./richtext";
import { explain, Simulator, type SimEvent } from "./simulator";

const $ = <T extends Element = HTMLElement>(q: string) => document.querySelector<T>(q)!;
const board = $<SVGSVGElement>("#board");
const bench = $("#bench"), panel = $("#panel"), shelf = $("#shelf"), toastBox = $("#toast");
const effects = new Effects($<HTMLCanvasElement>("#effects"), bench);
const notes = new Notes($("#sticky"), (ev) => {
  const p = toGrid(ev);
  return { x: p.x * GRID, y: p.y * GRID };
});
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const STORE = "circuit-lab", OPEN = "circuit-lab-open";

type Point = { x: number; y: number };
type Drag =
  | { kind: "pan"; x: number; y: number; cx: number; cy: number }
  /** `from` is where the mouse started. `group` is every part being moved, with its starting position. */
  | { kind: "part"; part: Part; from: Point; group: { part: Part; x: number; y: number }[]; before: string; moved: boolean }
  /** A selection box. `from` is its first corner, on the grid. It only shows once the mouse has really moved. */
  | { kind: "box"; x: number; y: number; from: Point; moved: boolean }
  | { kind: "wire"; x: number; y: number };

let circuit: Circuit = load() ?? { parts: [], wires: [] };
/** The open file, as "example/<id>" or "custom/<id>". Null when the mat was never saved. */
let open: string | null = null;
/** What the open file holds, to tell whether there are unsaved changes. */
let saved = "";
let custom: (NamedCircuit & { id: string })[] = [];
let picked = new Set<string>();
/** The selected part or wire when there is exactly one. Null for none or a group. Change both with `pick`. */
let selected: string | null = null;
let sim: Simulator | null = null;
let accidents: SimEvent[] = [];
let view = { x: 0, y: 0, zoom: 1 };
let drag: Drag | null = null;
/** The pin a new wire is being pulled from. */
let pending: PinRef | null = null;
let pointer: Point = { x: 0, y: 0 };
let wireTool = false;
let routes = new Map<string, Point[]>();
const past: string[] = [], future: string[] = [];

/* ---------- Saving and undo ---------- */

function load(): Circuit | null {
  try {
    return checked(JSON.parse(localStorage.getItem(STORE) ?? "null"));
  } catch {
    return null;
  }
}
/** Drops anything in a saved circuit that this app would not understand. */
function checked(c: Circuit | null): Circuit | null {
  if (!c || !Array.isArray(c.parts) || !Array.isArray(c.wires)) return null;
  const parts = c.parts.filter((p) => p.type in PARTS && [p.x, p.y, p.rot, p.value].every(Number.isFinite) && /^[\w-]+$/.test(p.id));
  const real = (r: PinRef) => parts.some((p) => p.id === r.part && !!PARTS[p.type].pins[r.pin]);
  return { parts, wires: c.wires.filter((w) => /^[\w-]+$/.test(w.id) && real(w.a) && real(w.b)) };
}
const snapshot = () => JSON.stringify(circuit);
function save(): void {
  try {
    localStorage.setItem(STORE, snapshot());
    if (open) localStorage.setItem(OPEN, open); else localStorage.removeItem(OPEN);
  } catch { /* Private browsing: keep working without saving. */ }
  showFile();
}
function change(edit: () => void): void {
  const before = snapshot();
  edit();
  remember(before);
  render();
}
function remember(before: string): void {
  if (before === snapshot()) return;
  past.push(before);
  if (past.length > 100) past.shift();
  future.length = 0;
  save();
}
function travel(from: string[], to: string[]): void {
  if (!from.length || locked()) return;
  to.push(snapshot());
  circuit = JSON.parse(from.pop()!);
  pending = null;
  select(null);
  save();
}
const newId = () => `p${crypto.randomUUID().slice(0, 8)}`;
const partOf = (id: string | null) => circuit.parts.find((p) => p.id === id);

/* ---------- Drawing ---------- */

function render(): void {
  const { width, height } = board.getBoundingClientRect();
  const w = width / view.zoom, h = height / view.zoom;
  const left = view.x - w / 2, top = view.y - h / 2;
  board.setAttribute("viewBox", `${left} ${top} ${w} ${h}`);
  notes.follow(view, width, height);
  const joined = new Set(circuit.wires.flatMap((x) => [`${x.a.part}:${x.a.pin}`, `${x.b.part}:${x.b.pin}`]));
  routes = routeAll(circuit);
  const colors = wireColors(circuit);
  const wires = circuit.wires.map((x) => {
    const d = pathData(routes.get(x.id)!);
    return `<g class="wire ${colors.get(x.id)} ${picked.has(x.id) ? "selected" : ""} ${x.broken ? "broken" : ""}" data-wire="${x.id}"><path class="wide" d="${d}"/><path class="core" d="${d}"/><path class="flow" d="${d}"/></g>`;
  }).join("");
  const at = drag?.kind === "box" && drag.moved ? drag.from : null;
  const box = at ? `<rect class="select-box" x="${Math.min(at.x, pointer.x) * GRID}" y="${Math.min(at.y, pointer.y) * GRID}" width="${Math.abs(at.x - pointer.x) * GRID}" height="${Math.abs(at.y - pointer.y) * GRID}"/>` : "";
  board.innerHTML = `<defs><pattern id="grid" width="${GRID * 5}" height="${GRID * 5}" patternUnits="userSpaceOnUse">
      <path class="grid-line" opacity="0.45" d="M20 0V100M40 0V100M60 0V100M80 0V100M0 20H100M0 40H100M0 60H100M0 80H100"/><path class="grid-line" d="M0 0H100M0 0V100"/></pattern></defs>
    <rect x="${left}" y="${top}" width="${w}" height="${h}" fill="url(#grid)" data-blank/>
    ${wires}<path class="preview" d=""/>${circuit.parts.map((p) => drawPart(p, joined, picked.has(p.id))).join("")}${box}`;
  board.classList.toggle("powered", !!sim);
  $("#hint").textContent = circuit.parts.length ? "" : "Drag parts here from the left. Then drag from one round pin to another to join them with a wire.";
  $<HTMLButtonElement>("#undo").disabled = !past.length || !!sim;
  $<HTMLButtonElement>("#redo").disabled = !future.length || !!sim;
  $<HTMLButtonElement>("#clear").disabled = !circuit.parts.length || !!sim;
  shelf.classList.toggle("locked", !!sim);
  preview();
  animate(0);
}

function preview(): void {
  const line = $<SVGPathElement>(".preview");
  if (!pending) return line.setAttribute("d", "");
  const p = partOf(pending.part)!;
  const from = pinPosition(p, pending.pin);
  const near = pinNear(pointer);
  const to = near ? pinPosition(partOf(near.part)!, near.pin) : snap(pointer);
  line.setAttribute("d", pathData(routeBetween(circuit, from, { x: 0, y: 0 }, to, { x: 0, y: 0 })));
}

const spins = new Map<string, number>();
let flowPhase = 0;

/** Updates everything that moves or glows without redrawing the board. */
function animate(dt: number): void {
  flowPhase += dt;
  let beeping = false;
  for (const el of board.querySelectorAll<SVGGElement>(".part")) {
    const p = partOf(el.dataset.part!)!;
    const r = sim?.readings.get(p.id);
    const live = (name: string) => el.querySelector<SVGElement>(`[data-live="${name}"]`);
    const alive = !!r && !p.broken;
    el.classList.toggle("hot", !p.broken && ((sim?.heat.get(p.id) ?? 0) > 0.15 || !!sim?.damaged.has(p.id)));
    const glow = (n: number) => live("glow")?.setAttribute("opacity", n.toFixed(2));
    switch (p.type) {
      case "led": case "ledYellow": case "ledGreen": case "ledBlue": glow(alive ? Math.min(0.65, Math.sqrt(Math.max(0, r.amps) / 0.02) * 0.5) : 0); break;
      case "lamp": glow(alive ? Math.min(0.75, (Math.abs(r.volts) / 9) ** 2 * 0.6) : 0); break;
      case "board": glow(alive && !sim!.tripped.has(p.id) ? 1 : 0.15); break;
      case "buzzer": {
        const on = alive && r.volts > 2.8;
        beeping ||= on;
        glow(on ? 1 : 0);
        break;
      }
      case "motor": {
        const turn = (spins.get(p.id) ?? 0) + (alive && !calm.matches ? r.volts * 90 * dt : 0);
        spins.set(p.id, turn);
        live("spin")!.setAttribute("transform", `rotate(${turn % 360})`);
        break;
      }
      case "servo": {
        // The arm sweeps while it is running and stays put when it stops.
        const on = alive && sim!.moving.has(p.id);
        const t = (spins.get(p.id) ?? 0) + (on ? dt : 0);
        spins.set(p.id, t);
        // A damaged servo keeps going, but it twitches.
        const twitch = on && sim!.damaged.has(p.id) && !calm.matches ? (Math.random() - 0.5) * 30 : 0;
        live("horn")!.setAttribute("transform", `rotate(${Math.sin(t * (calm.matches ? 0.5 : 2)) * 60 + twitch})`);
        break;
      }
      case "supply": live("setting")!.textContent = p.broken ? "" : `${p.value} V`; break;
      case "voltmeter": live("readout")!.textContent = alive ? format(r.volts, "V") : "--"; break;
      case "ammeter": live("readout")!.textContent = alive ? format(r.amps, "A") : "--"; break;
      case "switch": live("lever")!.setAttribute("transform", p.closed ? "" : "rotate(-28 -18 0)"); break;
      case "button": live("cap")!.setAttribute("r", p.closed ? "8" : "11"); break;
      case "pot": live("wiper")!.setAttribute("transform", `translate(${(p.value - 50) * 0.44} 0)`); break;
    }
  }
  effects.setBeep(beeping);
  for (const el of board.querySelectorAll<SVGGElement>(".wire")) {
    const amps = sim?.readings.get(el.dataset.wire!)?.amps ?? 0;
    const flow = el.querySelector<SVGPathElement>(".flow")!;
    const size = Math.abs(amps);
    flow.style.opacity = size > 1e-4 ? "1" : "0";
    if (size > 1e-4 && !calm.matches) {
      const speed = Math.min(170, 26 * Math.log10(size / 1e-4) + 8);
      const offset = Number(flow.dataset.at ?? 0) - Math.sign(amps) * speed * dt;
      flow.dataset.at = String(offset % 18);
      flow.style.strokeDashoffset = flow.dataset.at;
    }
    el.classList.toggle("hot", (sim?.heat.get(el.dataset.wire!) ?? 0) > 0.15);
  }
}

/* ---------- Side panel ---------- */

function showPanel(): void {
  const p = partOf(selected);
  const wire = circuit.wires.find((w) => w.id === selected);
  if (picked.size > 1) {
    const parts = circuit.parts.filter((x) => picked.has(x.id)), points = parts.filter((x) => x.type === "junction").length;
    const wires = circuit.wires.filter((w) => picked.has(w.id)).length;
    const count = (n: number, name: string) => (n ? [`${n} ${name}${n > 1 ? "s" : ""}`] : []);
    panel.innerHTML = `<h2>Group selected</h2><p>${[...count(parts.length - points, "part"), ...count(points, "joining point"), ...count(wires, "wire")].join(", ")}.</p>
      <p class="muted">Drag any selected part to move them all. Copying keeps the wires between them. Deleting also removes wires that lead to other parts.</p>
      <div class="row"><button type="button" data-do="copy">Copy</button><button type="button" data-do="delete" ${sim ? "disabled" : ""}>Delete</button></div>`;
  } else if (p) {
    const spec = PARTS[p.type], e = spec.edit;
    const adjustable = e && (!sim || p.type === "pot" || p.type === "supply" || p.type === "servo");
    const slider = e && (e.unit === "%" || p.type === "supply");
    panel.innerHTML = `<h2>${spec.name}</h2><p>${spec.about}</p><p class="muted">${spec.limit}</p>
      ${spec.pins.length > 1 ? `<div class="readings"><div><span>Volts</span><b data-r="volts"></b></div><div><span>Amps</span><b data-r="amps"></b></div><div><span>Watts</span><b data-r="watts"></b></div></div>` : ""}
      ${e ? `<div class="field"><label for="value">${e.label} (${e.unit})</label>
        <input id="value" type="${slider ? "range" : "number"}" min="${e.min}" max="${e.max}" step="${slider ? e.step : "any"}" value="${p.value}" ${adjustable ? "" : "disabled"}/>
        ${slider ? `<output class="muted">${format(p.value, e.unit)}</output>` : ""}
        <div class="row">${(e.presets ?? []).map((n) => `<button type="button" data-preset="${n}" ${adjustable ? "" : "disabled"}>${format(n, e.unit)}</button>`).join("")}</div></div>` : ""}
      <div class="row">${p.type === "switch" ? `<button type="button" data-do="flip">${p.closed ? "Open switch" : "Close switch"}</button>` : ""}
        ${p.broken && !sim ? `<button type="button" data-do="repair">Replace it</button>` : ""}
        <button type="button" data-do="rotate" ${sim ? "disabled" : ""}>Rotate</button><button type="button" data-do="delete" ${sim ? "disabled" : ""}>Delete</button></div>`;
  } else if (wire) {
    panel.innerHTML = `<h2>Wire</h2><p>Carries current with almost no resistance. The moving dots show which way it flows.</p><p class="muted">Red wires join to +, blue to − or ground, and violet to a signal pin. Yellow wires are somewhere in between.</p><p class="muted">Melts above 10 A.</p>
      <div class="readings"><div><span>Volts lost</span><b data-r="volts"></b></div><div><span>Amps</span><b data-r="amps"></b></div><div><span>Watts</span><b data-r="watts"></b></div></div>
      <div class="row">${wire.broken && !sim ? `<button type="button" data-do="repair">Replace it</button>` : ""}<button type="button" data-do="delete" ${sim ? "disabled" : ""}>Delete</button></div>`;
  } else {
    const broken = [...circuit.parts, ...circuit.wires].some((x) => x.broken);
    panel.innerHTML = `${accidents.map((a) => `<section class="accident ${a.kind === "boom" || a.kind === "damage" ? "" : "gentle"}"><h2>${a.title}</h2><p>${a.why}</p><p><b>How to fix it:</b> ${a.fix}</p></section>`).join("")}
      ${broken && !sim ? `<div class="row"><button type="button" data-do="repair-all">Replace everything that broke</button></div>` : ""}
      ${sim ? `<h3>What is happening</h3><div id="notes"></div>` : ""}
      ${open ? `<section class="about-circuit"><h2></h2><div class="text"></div>${isCustom() ? `<div class="row"><button type="button" data-do="edit-info">Edit name and description</button></div>` : ""}</section>` : ""}
      ${sim || accidents.length ? "" : `<h2>How to use it</h2><ol>
        <li>Drag parts onto the green mat.</li><li>Drag from one round pin to another to add a wire. Let go on the mat to turn a corner.</li>
        <li>Turn the power on and see what happens.</li><li>Drag a sticky note onto anything you want to explain. Notes disappear when you open another circuit, so use Save picture to keep them.</li></ol>
        <h3>Mouse</h3><p class="muted">Left-drag on empty mat draws a box that selects every part it touches. Right-drag on empty mat moves around, and scrolling zooms. On parts and pins, both buttons do the same thing.</p>
        <h3>Handy keys</h3><p class="muted">Ctrl+C copies what is selected and Ctrl+V pastes it at the mouse. R rotates one part, Delete or Backspace removes, Esc cancels a wire, arrow keys nudge.</p>
        <p class="muted">Explosions only happen on screen. This page cannot affect your computer's hardware.</p>`}`;
    const file = openFileInfo();
    if (file) {
      const text = panel.querySelector<HTMLElement>(".about-circuit .text")!;
      panel.querySelector(".about-circuit h2")!.textContent = file.name;
      showText(text, file.description ?? "No description yet.");
      text.classList.toggle("muted", !file.description);
      text.hidden = !file.description && !isCustom();
    }
  }
  updatePanel();
}

function updatePanel(): void {
  const r = selected ? sim?.readings.get(selected) : undefined;
  for (const [key, unit] of [["volts", "V"], ["amps", "A"], ["watts", "W"]] as const) {
    const el = panel.querySelector(`[data-r="${key}"]`);
    if (el) el.textContent = r ? format(Math.abs(r[key]), unit) : "--";
  }
  const story = panel.querySelector("#notes");
  if (story && sim) {
    const html = explain(circuit, sim).map((n) => `<p>${n}</p>`).join("");
    if (story.innerHTML !== html) story.innerHTML = html;
  }
}

/** Changes the selection without redrawing. */
function pick(ids: Iterable<string>): void {
  picked = new Set(ids);
  selected = picked.size === 1 ? [...picked][0] : null;
}
function select(id: string | null): void {
  pick(id ? [id] : []);
  render();
  showPanel();
}

panel.addEventListener("input", (ev) => {
  const input = ev.target as HTMLInputElement;
  const p = partOf(selected);
  if (input.id === "value" && p) setValue(p, input.valueAsNumber);
});
panel.addEventListener("change", (ev) => {
  const p = partOf(selected);
  if ((ev.target as HTMLElement).id === "value" && p) (ev.target as HTMLInputElement).value = String(p.value);
});
function setValue(p: Part, value: number): void {
  const e = PARTS[p.type].edit!;
  if (!Number.isFinite(value)) return;
  change(() => { p.value = Math.min(e.max, Math.max(e.min, value)); });
  const out = panel.querySelector("output");
  if (out) out.textContent = format(p.value, e.unit);
}
panel.addEventListener("click", (ev) => {
  const button = (ev.target as HTMLElement).closest("button");
  const p = partOf(selected);
  if (!button) return;
  if (button.dataset.preset && p) { setValue(p, Number(button.dataset.preset)); return showPanel(); }
  switch (button.dataset.do) {
    case "rotate": return rotate();
    case "copy": return copyPicked();
    case "delete": return remove();
    case "flip": if (p) flip(p); return;
    case "repair": return repair((x) => x.id === selected);
    case "repair-all": return repair(() => true);
    case "edit-info": return editInfo();
  }
});

/* ---------- Editing ---------- */

let toastTimer = 0;
function toast(message: string): void {
  toastBox.textContent = message;
  toastBox.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastBox.classList.remove("show"), 3200);
}
/** Good bench habit: no rewiring while the power is on. */
function locked(): boolean {
  if (sim) toast("Turn the power off before changing the circuit. That is a good habit with real parts too.");
  return !!sim;
}
function addPart(type: PartType, at: Point): void {
  if (locked()) return;
  const id = newId();
  change(() => circuit.parts.push({
    id, type, ...at, rot: 0, value: PARTS[type].value, ...(type === "switch" || type === "button" ? { closed: false } : {}),
  }));
  select(id);
}
function connect(a: PinRef, b: PinRef): void {
  const same = (p: PinRef, q: PinRef) => p.part === q.part && p.pin === q.pin;
  if (same(a, b) || circuit.wires.some((w) => (same(w.a, a) && same(w.b, b)) || (same(w.a, b) && same(w.b, a)))) return;
  circuit.wires.push({ id: newId(), a, b });
}
function rotate(): void {
  if (picked.size > 1) return toast("Only one part can be rotated at a time.");
  const p = partOf(selected);
  if (p && !locked()) change(() => { p.rot = (p.rot + 1) % 4; });
}
function remove(): void {
  if (!picked.size || locked()) return;
  // Stop any wire or drag in progress first, because it may belong to the part being deleted.
  pending = null;
  drag = null;
  change(() => {
    circuit.parts = circuit.parts.filter((p) => !picked.has(p.id));
    circuit.wires = circuit.wires.filter((w) => ![w.id, w.a.part, w.b.part].some((id) => picked.has(id)));
  });
  select(null);
}
/** The last parts copied, with the wires between them. They stay available after opening another circuit. */
let copied: Circuit | null = null;
function copyPicked(): void {
  if (!picked.size) return;
  const group = copyGroup(circuit, picked);
  if (!group.parts.length) return toast("A wire can't be copied by itself. Select the parts at both ends too.");
  copied = group;
  toast(`${group.parts.length > 1 ? "Group" : PARTS[group.parts[0].type].name} copied. Press Ctrl+V to paste it.`);
}
/** Pastes at the mouse, or in the middle of the view when the mouse is off the mat. */
function paste(): void {
  if (!copied || drag || locked()) return;
  const made = placeGroup(circuit, copied, board.matches(":hover") ? pointer : { x: view.x / GRID, y: view.y / GRID }, newId);
  pending = null;
  pick([...made.parts, ...made.wires].map((x) => x.id));
  change(() => { circuit.parts.push(...made.parts); circuit.wires.push(...made.wires); });
  showPanel();
}
function repair(which: (x: Part | Wire) => boolean): void {
  change(() => [...circuit.parts, ...circuit.wires].filter(which).forEach((x) => delete x.broken));
  accidents = [];
  showPanel();
}
function flip(p: Part): void {
  p.closed = !p.closed;
  save();
  select(p.id);
}

/* ---------- Pointer input on the mat ---------- */

function toGrid(ev: { clientX: number; clientY: number }): Point {
  const r = board.getBoundingClientRect();
  return {
    x: (view.x + (ev.clientX - r.left - r.width / 2) / view.zoom) / GRID,
    y: (view.y + (ev.clientY - r.top - r.height / 2) / view.zoom) / GRID,
  };
}
const snap = (p: Point): Point => ({ x: Math.round(p.x), y: Math.round(p.y) });
function pinNear(at: Point): PinRef | null {
  let best: PinRef | null = null, distance = 0.7;
  for (const p of circuit.parts) PARTS[p.type].pins.forEach((_, pin) => {
    const q = pinPosition(p, pin), d = Math.hypot(q.x - at.x, q.y - at.y);
    if (d < distance) [best, distance] = [{ part: p.id, pin }, d];
  });
  return best;
}
function wireAt(ev: PointerEvent): string | undefined {
  return document.elementFromPoint(ev.clientX, ev.clientY)?.closest<SVGGElement>("[data-wire]")?.dataset.wire;
}
/** Ends the pending wire on a pin, on another wire, or at a new corner. */
function finishWire(ev: PointerEvent): void {
  const start = pending!;
  const end = pinNear(pointer);
  if (end) {
    pending = null;
    return change(() => connect(start, end));
  }
  const hit = wireAt(ev);
  const corner: PinRef = { part: newId(), pin: 0 };
  change(() => {
    circuit.parts.push({ id: corner.part, type: "junction", ...snap(pointer), rot: 0, value: 0 });
    const split = circuit.wires.find((w) => w.id === hit);
    if (split) {
      circuit.wires = circuit.wires.filter((w) => w !== split);
      connect(split.a, corner);
      connect(corner, split.b);
    }
    connect(start, corner);
  });
  pending = hit ? null : corner;
  if (pending) toast("Corner added. Click a pin to finish the wire, or press Esc to stop.");
  render();
}

/** True from a right press on the mat until its menu would open, which may be over something else after a drag. */
let rightPress = false;
window.addEventListener("pointerdown", () => { rightPress = false; }, true);
window.addEventListener("contextmenu", (ev) => {
  if (rightPress || board.contains(ev.target as Node)) ev.preventDefault();
  rightPress = false;
});

board.addEventListener("pointerdown", (ev) => {
  if (ev.button > 2) return;
  rightPress = ev.button === 2;
  // The left button draws a selection box. Other buttons move the view, and so do fingers, which have no right button.
  const boxing = ev.button === 0 && ev.pointerType !== "touch";
  board.setPointerCapture(ev.pointerId);
  // Clicking the mat does not clear highlighted text by itself, and Ctrl+C would then copy that text, not the part.
  getSelection()?.removeAllRanges();
  pointer = toGrid(ev);
  if (pending) return finishWire(ev);
  const pin = pinNear(pointer);
  const partEl = (ev.target as Element).closest<SVGGElement>("[data-part]");
  const p = partOf(partEl?.dataset.part ?? null);
  // A joining point is all pin, so holding Shift is how you move one.
  if (pin && !(partOf(pin.part)!.type === "junction" && ev.shiftKey)) {
    if (sim) { select(pin.part); return void locked(); }
    pending = pin;
    pick([pin.part]);
    drag = { kind: "wire", x: ev.clientX, y: ev.clientY };
    render();
    return showPanel();
  }
  if (p) {
    if (p.type === "button") p.closed = true;
    // Pressing a part that is already in a group keeps the group, so it can be dragged as one.
    if (!picked.has(p.id)) pick([p.id]);
    const group = circuit.parts.filter((x) => picked.has(x.id)).map((x) => ({ part: x, x: x.x, y: x.y }));
    drag = { kind: "part", part: p, from: pointer, group, before: snapshot(), moved: false };
    render();
    return showPanel();
  }
  const wire = (ev.target as Element).closest<SVGGElement>("[data-wire]")?.dataset.wire;
  if (boxing) drag = { kind: "box", x: ev.clientX, y: ev.clientY, from: pointer, moved: false };
  if (wire) {
    if (wireTool && !sim) toast("Start a wire from a round pin.");
    return select(wire);
  }
  if (!boxing) drag = { kind: "pan", x: ev.clientX, y: ev.clientY, cx: view.x, cy: view.y };
  if (picked.size) select(null);
});
board.addEventListener("pointermove", (ev) => {
  pointer = toGrid(ev);
  if (drag?.kind === "pan") {
    view.x = drag.cx - (ev.clientX - drag.x) / view.zoom;
    view.y = drag.cy - (ev.clientY - drag.y) / view.zoom;
    render();
  } else if (drag?.kind === "part" && !sim) {
    const by = snap({ x: pointer.x - drag.from.x, y: pointer.y - drag.from.y }), first = drag.group[0];
    if (first.x + by.x !== first.part.x || first.y + by.y !== first.part.y) {
      for (const g of drag.group) { g.part.x = g.x + by.x; g.part.y = g.y + by.y; }
      drag.moved = true;
      render();
    }
  } else if (drag?.kind === "box") {
    drag.moved ||= Math.hypot(ev.clientX - drag.x, ev.clientY - drag.y) > 4;
    if (!drag.moved) return;
    pick(inBox(circuit, drag.from, pointer));
    render();
  } else if (pending) preview();
});
function release(ev: PointerEvent): void {
  const d = drag;
  drag = null;
  for (const p of circuit.parts) if (p.type === "button" && p.closed) { p.closed = false; render(); }
  if (d?.kind === "part") {
    if (d.moved) remember(d.before);
    else if (d.part.type === "switch" && ev.type === "pointerup") flip(d.part);
    else if (picked.size > 1) select(d.part.id);
    render();
  }
  if (d?.kind === "box" && d.moved) { render(); showPanel(); }
  // A real drag finishes the wire on release. A plain click waits for a second click.
  // Nothing is pending if Esc or undo cancelled the wire during the drag.
  if (pending && d?.kind === "wire" && Math.hypot(ev.clientX - d.x, ev.clientY - d.y) > 8) finishWire(ev);
}
board.addEventListener("pointerup", release);
board.addEventListener("pointercancel", release);
function zoom(ev: WheelEvent): void {
  ev.preventDefault();
  const before = toGrid(ev);
  view.zoom = Math.min(3, Math.max(0.35, view.zoom * Math.exp(-ev.deltaY * 0.0012)));
  const after = toGrid(ev);
  view.x += (before.x - after.x) * GRID;
  view.y += (before.y - after.y) * GRID;
  render();
}
board.addEventListener("wheel", zoom, { passive: false });
$("#sticky").addEventListener("wheel", zoom, { passive: false });

window.addEventListener("keydown", (ev) => {
  if (document.querySelector("dialog[open]")) return;
  if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "s") {
    ev.preventDefault();
    if (isCustom()) void saveFile();
    else toast(CANNOT_SAVE);
    return;
  }
  if ((ev.target as HTMLElement).matches("input, select, textarea")) return;
  const key = ev.key.toLowerCase();
  if ((ev.ctrlKey || ev.metaKey) && (key === "z" || key === "y")) {
    ev.preventDefault();
    return key === "y" || ev.shiftKey ? travel(future, past) : travel(past, future);
  }
  if ((ev.ctrlKey || ev.metaKey) && !ev.shiftKey && !ev.altKey) {
    // Highlighted text, such as a formula, is copied by the browser as usual.
    if (key === "c" && getSelection()?.isCollapsed !== false) return copyPicked();
    if (key === "v") { ev.preventDefault(); return paste(); }
  }
  if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
  const nudge = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[key];
  if (key === "escape") { pending = null; if (drag?.kind === "box") drag = null; setWireTool(false); select(null); }
  else if (key === "r") rotate();
  else if (key === "delete" || key === "backspace") remove();
  else if (nudge && circuit.parts.some((p) => picked.has(p.id))) {
    ev.preventDefault();
    if (!locked()) change(() => { for (const p of circuit.parts) if (picked.has(p.id)) { p.x += nudge[0]; p.y += nudge[1]; } });
  }
});

/* ---------- Parts shelf ---------- */

function setWireTool(on: boolean): void {
  wireTool = on;
  $("#wire-tool").setAttribute("aria-pressed", String(on));
}
function thumbnail(type: PartType): string {
  const [w, h] = PARTS[type].half;
  const bw = Math.max(w, 2) * GRID + 10, bh = Math.max(h, 1) * GRID + 10;
  return `<svg viewBox="${-bw} ${-bh} ${bw * 2} ${bh * 2}" aria-hidden="true">${symbol(type)}</svg>`;
}
{
  const groups = [...new Set(Object.values(PARTS).map((p) => p.group))];
  shelf.innerHTML = groups.map((g) => `<section class="group" data-group="${g}"><h2><button type="button">${g}</button></h2><div class="items">${g === "Basics" ? `<button type="button" class="item" id="wire-tool" aria-pressed="false"><svg viewBox="-50 -30 100 60" aria-hidden="true"><path d="M-34 12H0V-12H34" stroke="#e9b44c" stroke-width="5" fill="none"/><circle cx="-34" cy="12" r="5" fill="#ffd9a8"/><circle cx="34" cy="-12" r="5" fill="#ffd9a8"/></svg>Wire</button><button type="button" class="item" data-type="note"><svg viewBox="-50 -30 100 60" aria-hidden="true">${NOTE_ICON}</svg>Sticky note</button>` : ""}
    ${(Object.keys(PARTS) as PartType[]).filter((t) => PARTS[t].group === g).map((t) => `<button type="button" class="item" data-type="${t}">${thumbnail(t)}${PARTS[t].name}</button>`).join("")}</div></section>`).join("");
}

/** Panels and shelf groups that are minimized, remembered for next time. */
const FOLDED = "circuit-lab-folded";
const folded = new Set<string>();
try {
  const names = JSON.parse(localStorage.getItem(FOLDED) ?? "[]");
  if (Array.isArray(names)) names.forEach((n) => folded.add(n));
} catch { /* Private browsing or a damaged setting: show everything. */ }
for (const box of document.querySelectorAll<HTMLElement>(".side, .group")) {
  const name = box.dataset.group ?? box.id;
  const button = box.querySelector<HTMLButtonElement>(box.dataset.group ? "h2 button" : ".fold")!;
  const show = () => {
    box.classList.toggle("folded", folded.has(name));
    button.setAttribute("aria-expanded", String(!folded.has(name)));
    button.title = `${folded.has(name) ? "Expand" : "Minimize"} ${button.textContent}`;
  };
  button.addEventListener("click", () => {
    if (!folded.delete(name)) folded.add(name);
    show();
    try { localStorage.setItem(FOLDED, JSON.stringify([...folded])); } catch { /* Private browsing. */ }
  });
  show();
}
resizable([$("#left"), $("#right")]);
$("#wire-tool").addEventListener("click", () => {
  if (locked()) return;
  setWireTool(!wireTool);
  if (wireTool) toast("Click a round pin, then click another one to join them.");
});

let carry: { type: PartType | "note"; x: number; y: number; ghost?: SVGSVGElement } | null = null;
let justDropped = false;
/** Notes are not wired to anything, so they may be added while the power is on. */
function addNote(at: Point): void {
  pending = null;
  // Nothing on the board stays selected, so keys pressed for the note cannot change a part.
  select(null);
  notes.add({ x: at.x * GRID, y: at.y * GRID });
}
shelf.addEventListener("pointerdown", (ev) => {
  const type = (ev.target as Element).closest<HTMLElement>("[data-type]")?.dataset.type as PartType | "note" | undefined;
  justDropped = false;
  if (type && ev.button === 0) carry = { type, x: ev.clientX, y: ev.clientY };
});
window.addEventListener("pointermove", (ev) => {
  if (!carry) return;
  if (!carry.ghost && Math.hypot(ev.clientX - carry.x, ev.clientY - carry.y) > 6) {
    if (carry.type !== "note" && locked()) { carry = null; return; }
    carry.ghost = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    carry.ghost.id = "ghost";
    carry.ghost.setAttribute("viewBox", "-50 -35 100 70");
    carry.ghost.innerHTML = carry.type === "note" ? NOTE_ICON : symbol(carry.type);
    document.body.append(carry.ghost);
  }
  if (carry.ghost) { carry.ghost.style.left = `${ev.clientX}px`; carry.ghost.style.top = `${ev.clientY}px`; }
});
function drop(ev: PointerEvent): void {
  if (!carry) return;
  const { type, ghost } = carry;
  carry = null;
  if (!ghost) return;
  ghost.remove();
  justDropped = true;
  const r = bench.getBoundingClientRect();
  const inside = ev.clientX > r.left && ev.clientX < r.right && ev.clientY > r.top && ev.clientY < r.bottom;
  if (!inside || ev.type !== "pointerup") return;
  if (type === "note") addNote(toGrid(ev));
  else addPart(type, snap(toGrid(ev)));
}
window.addEventListener("pointerup", drop);
window.addEventListener("pointercancel", drop);
shelf.addEventListener("click", (ev) => {
  const type = (ev.target as Element).closest<HTMLElement>("[data-type]")?.dataset.type as PartType | "note" | undefined;
  if (!type || justDropped) return;
  if (type === "note") return addNote({ x: view.x / GRID, y: view.y / GRID });
  // A click (or Enter) drops the part in the first free spot near the middle.
  const middle = snap({ x: view.x / GRID, y: view.y / GRID });
  for (let i = 0; i < 40; i++) {
    const at = { x: middle.x + ((i % 5) - 2) * 6, y: middle.y + (Math.floor(i / 5) - 1) * 4 };
    if (circuit.parts.every((p) => Math.abs(p.x - at.x) > 5 || Math.abs(p.y - at.y) > 3)) return addPart(type, at);
  }
  addPart(type, middle);
});

/* ---------- Power ---------- */

function setPower(on: boolean): void {
  if (on && !circuit.parts.length) return toast("Add some parts first.");
  pending = null;
  setWireTool(false);
  accidents = [];
  if (on) for (const x of [...circuit.parts, ...circuit.wires]) delete x.broken;
  sim = on ? new Simulator(circuit) : null;
  // Work out the first moment now, so the panel never describes an unsolved circuit.
  sim?.step(1 / 60);
  save();
  const button = $("#power");
  button.setAttribute("aria-pressed", String(on));
  $("#power-label").textContent = on ? "Turn power off" : "Turn power on";
  select(null);
}

function screenPoint(id: string): Point {
  const p = partOf(id);
  const path = routes.get(id);
  const at = p ?? path![Math.floor(path!.length / 2)];
  const r = board.getBoundingClientRect();
  return { x: (at.x * GRID - view.x) * view.zoom + r.width / 2, y: (at.y * GRID - view.y) * view.zoom + r.height / 2 };
}

let last = performance.now(), owed = 0, nextText = 0;
function tick(now: number): void {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (sim) {
    owed = Math.min(owed + dt, 0.1);
    const happened: SimEvent[] = [];
    while (owed >= 1 / 60) {
      owed -= 1 / 60;
      happened.push(...sim.step(1 / 60));
    }
    for (const [id, heat] of sim.heat) {
      if (heat > 0.15 && heat < 1 && Math.random() < 0.25) { const q = screenPoint(id); effects.smoke(q.x, q.y); }
    }
    for (const id of sim.damaged.keys()) if (Math.random() < 0.12) { const q = screenPoint(id); effects.smoke(q.x, q.y); }
    if (happened.length) {
      for (const e of happened) {
        const q = screenPoint(e.id);
        if (e.kind === "boom") effects.explode(q.x, q.y, circuit.parts.some((p) => p.id === e.id && p.type in LED_VOLTS) ? "POP!" : "BOOM!");
        else effects.smoke(q.x, q.y);
      }
      accidents.push(...happened);
      save();
      select(null);
      if (folded.has("right")) toast(`${happened[0].title}. Expand Details to see why.`);
    }
    animate(dt);
    if (now > nextText) { nextText = now + 150; updatePanel(); }
  }
  effects.frame(dt);
  requestAnimationFrame(tick);
}

/* ---------- Toolbar ---------- */

function fit(): void {
  const r = board.getBoundingClientRect();
  const boxes = notes.boxes();
  if (!circuit.parts.length && !boxes.length) view = { x: 0, y: 0, zoom: 1.2 };
  else {
    const xs = circuit.parts.flatMap((p) => [p.x - 4, p.x + 4]).concat(boxes.flatMap((b) => [b.x / GRID - 1, (b.x + b.w) / GRID + 1]));
    const ys = circuit.parts.flatMap((p) => [p.y - 3, p.y + 3]).concat(boxes.flatMap((b) => [b.y / GRID - 1, (b.y + b.h) / GRID + 1]));
    const [l, rr, t, b] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    view = {
      x: ((l + rr) / 2) * GRID, y: ((t + b) / 2) * GRID,
      zoom: Math.min(1.6, Math.max(0.35, Math.min(r.width / ((rr - l) * GRID), r.height / ((b - t) * GRID)))),
    };
  }
  render();
}

/* ---------- Circuit files ---------- */

const CANNOT_SAVE = "Only your own circuits can be saved. Use Add New to make one.";
const picker = $<HTMLSelectElement>("#circuits"), saveButton = $<HTMLButtonElement>("#save");
const newDialog = $<HTMLDialogElement>("#new-dialog"), leaveDialog = $<HTMLDialogElement>("#leave-dialog");
const newName = $<HTMLInputElement>("#new-name"), newCopy = $<HTMLInputElement>("#new-copy"), newError = $("#new-error");
const newDescription = $<HTMLTextAreaElement>("#new-description");

const isCustom = () => !!open?.startsWith("custom/");
const openId = () => open!.slice(open!.indexOf("/") + 1);
/** The open file as it was last saved, with its name and description. */
const openFileInfo = (): NamedCircuit | undefined => (isCustom() ? custom.find((c) => c.id === openId()) : open ? EXAMPLES[openId()] : undefined);
/** Files are stored repaired, so burnt parts do not come back. */
const repaired = (c: Circuit): Circuit => JSON.parse(JSON.stringify(c, (key, value) => (key === "broken" ? undefined : value)));
/** Flipping a switch or burning a part is using the circuit, not changing it. */
const design = (c: Circuit) => JSON.stringify(c, (key, value) => (key === "broken" || key === "closed" ? undefined : value));
const changed = () => (open ? design(circuit) !== saved : circuit.parts.length > 0);

function fileCircuit(key: string | null): Circuit | null {
  if (key?.startsWith("example/") && EXAMPLES[key.slice(8)]) return example(key.slice(8));
  const found = custom.find((c) => `custom/${c.id}` === key);
  return found ? checked(structuredClone(found)) : null;
}
/** Matches the menu and Save button to what is on the mat. */
function showFile(): void {
  picker.value = open ?? "";
  picker.options[0].textContent = circuit.parts.length ? "Unsaved circuit" : "Open a circuit";
  saveButton.disabled = !isCustom();
  saveButton.textContent = isCustom() && changed() ? "Save •" : "Save";
  saveButton.title = isCustom() ? (changed() ? "You have unsaved changes (Ctrl+S)" : "All changes saved") : CANNOT_SAVE;
}
function fillPicker(): void {
  const group = (label: string, items: [string, string][]) => {
    const g = document.createElement("optgroup");
    g.label = label;
    g.append(...items.map(([key, name]) => new Option(name, key)));
    return g;
  };
  const none = new Option("", "");
  none.hidden = true;
  picker.replaceChildren(none,
    ...(custom.length ? [group("My circuits", custom.map((c) => [`custom/${c.id}`, c.name]))] : []),
    group("Examples", Object.entries(EXAMPLES).map(([id, e]) => [`example/${id}`, e.name])));
  showFile();
}
async function api(method: string, path = "", data?: unknown) {
  let res: Response, reply;
  try {
    res = await fetch(`/api/circuits${path}`, { method, headers: { "content-type": "application/json" }, body: data ? JSON.stringify(data) : undefined });
    reply = await res.json();
  } catch {
    throw new Error("Could not reach Circuit Lab's server. Is it still running?");
  }
  if (!res.ok) throw new Error(reply.error);
  return reply;
}
async function saveFile(): Promise<boolean> {
  const id = openId(), file = custom.find((c) => c.id === id)!;
  const copy = repaired(circuit);
  try {
    Object.assign(file, await api("PUT", `/${id}`, { name: file.name, description: file.description, ...copy }));
  } catch (e) {
    toast(`Not saved. ${(e as Error).message}`);
    return false;
  }
  if (open === `custom/${id}`) saved = design(copy);
  showFile();
  toast(`Saved "${file.name}".`);
  return true;
}
/** Asks before throwing away unsaved changes. True when it is fine to go on. */
async function mayLeave(): Promise<boolean> {
  if (!changed()) return true;
  $("#leave-save").hidden = !isCustom();
  $("#leave-text").textContent = isCustom() ? "This circuit has changes you have not saved."
    : `${open ? "Examples can't be changed, so your edits" : "This circuit was never saved, so it"} will be lost. To keep a copy, cancel, choose Add New and tick "Start with a copy".`;
  leaveDialog.returnValue = "";
  leaveDialog.showModal();
  await new Promise((done) => leaveDialog.addEventListener("close", done, { once: true }));
  return leaveDialog.returnValue === "discard" || (leaveDialog.returnValue === "save" && await saveFile());
}
function openFile(key: string, keepNotes = false): void {
  const c = fileCircuit(key);
  if (!c) return toast("That circuit could not be opened.");
  if (sim) setPower(false);
  accidents = [];
  pending = null;
  if (!keepNotes) notes.clear();
  // Undo stays inside one circuit, so it can never put one circuit's parts into another's file.
  past.length = future.length = 0;
  circuit = c;
  open = key;
  saved = design(c);
  save();
  select(null);
  fit();
}
picker.addEventListener("change", async () => {
  const key = picker.value;
  if (await mayLeave()) openFile(key);
  showFile();
});
saveButton.addEventListener("click", () => void saveFile());
/** The circuit whose name and description are being edited. Null when the dialog is making a new one. */
let editing: (NamedCircuit & { id: string }) | null = null;
function showInfoDialog(file: typeof editing): void {
  editing = file;
  newName.value = file?.name ?? "";
  newDescription.value = file?.description ?? "";
  newError.textContent = "";
  newCopy.checked = false;
  $("#new-copy-row").hidden = !!file || !circuit.parts.length;
  $("#new-title").textContent = file ? "Edit name and description" : "New circuit";
  $("#new-submit").textContent = file ? "Save" : "Create";
  newDialog.showModal();
}
function editInfo(): void {
  const file = isCustom() && custom.find((c) => c.id === openId());
  if (file) showInfoDialog(file);
}
/** Saves only the name and description. Unsaved changes on the mat stay unsaved. */
async function saveInfo(file: NamedCircuit & { id: string }, name: string, description: string): Promise<void> {
  const { id, parts, wires } = file;
  const done = await api("PUT", `/${id}`, { name, description, parts, wires });
  file.name = done.name;
  file.description = done.description;
  custom.sort((a, b) => a.name.localeCompare(b.name));
  fillPicker();
  showPanel();
  newDialog.close();
  toast(`Saved "${file.name}".`);
}
$("#new").addEventListener("click", () => showInfoDialog(null));
$("#new-cancel").addEventListener("click", () => newDialog.close());
newName.addEventListener("input", () => { newError.textContent = ""; });
formatting(newDescription, $("#new-format"), () => { newError.textContent = `Descriptions can be up to ${newDescription.maxLength} characters, so there is no room for more formatting.`; });
let creating = false;
newDialog.addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const name = newName.value.trim(), description = newDescription.value;
  if (!name) newError.textContent = "Type a name first.";
  if (!name || creating) return;
  creating = true;
  try {
    if (editing) return await saveInfo(editing, name, description);
    if (!newCopy.checked && !(await mayLeave())) return;
    const made = await api("POST", "", { name, description, ...(newCopy.checked ? repaired(circuit) : { parts: [], wires: [] }) });
    custom = [...custom, made].sort((a, b) => a.name.localeCompare(b.name));
    fillPicker();
    openFile(`custom/${made.id}`, newCopy.checked);
    newDialog.close();
    toast(`Created "${name}".`);
  } catch (e) {
    newError.textContent = (e as Error).message;
  } finally {
    creating = false;
  }
});
/** Reopens the file from last time, keeping any edits that were not saved. */
async function start(): Promise<void> {
  let last: string | null = null;
  try { last = localStorage.getItem(OPEN); } catch { /* Private browsing. */ }
  try { custom = await api("GET"); } catch (e) { toast((e as Error).message); }
  const file = fileCircuit(last);
  if (file) { open = last; saved = design(file); }
  fillPicker();
  showPanel();
}

$("#power").addEventListener("click", () => setPower(!sim));
$("#undo").addEventListener("click", () => travel(past, future));
$("#redo").addEventListener("click", () => travel(future, past));
$("#fit").addEventListener("click", fit);
$("#clear").addEventListener("click", () => {
  if (locked()) return;
  accidents = [];
  pending = null;
  change(() => { circuit = { parts: [], wires: [] }; });
  select(null);
  toast("Cleared. Undo brings it back.");
});
$("#picture").addEventListener("click", async () => {
  const name = open ? picker.selectedOptions[0].text : "Circuit";
  const now = new Date(), two = (n: number) => String(n).padStart(2, "0");
  const time = `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())} ${two(now.getHours())}.${two(now.getMinutes())}.${two(now.getSeconds())}`;
  try {
    const picture = await takePicture(board, notes);
    if (!picture) return toast("Add some parts or notes first.");
    download(picture, `${name.replace(/[\\/:*?"<>|]/g, "")} ${time}.png`);
    toast("Picture saved to your downloads.");
  } catch (e) {
    console.error(e);
    toast("The picture could not be made.");
  }
});
$("#sound").addEventListener("click", () => {
  effects.sound = !effects.sound;
  $("#sound").textContent = effects.sound ? "Sound on" : "Sound off";
  $("#sound").setAttribute("aria-pressed", String(effects.sound));
});

const formulas = $("#formulas"), formulasButton = $("#formulas-button");
function showFormulas(on: boolean): void {
  formulas.hidden = !on;
  formulasButton.setAttribute("aria-expanded", String(on));
}
formulasButton.addEventListener("click", () => showFormulas(formulas.hidden));
$("#formulas-close").addEventListener("click", () => { showFormulas(false); formulasButton.focus(); });
formulas.addEventListener("keydown", (ev) => {
  // Keys used while reading should scroll the formulas, not move or delete the selected part.
  if (!ev.ctrlKey && !ev.metaKey) ev.stopPropagation();
  if (ev.key === "Escape") { showFormulas(false); formulasButton.focus(); }
});

new ResizeObserver(render).observe(board);
fillPicker();
fit();
showPanel();
void start();
requestAnimationFrame(tick);
