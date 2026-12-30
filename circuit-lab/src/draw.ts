/** Turns parts and wires into SVG. One grid square is `GRID` units wide. */
import { format, PARTS, pinPosition, type Circuit, type Part, type PartType, type PinRef } from "./parts";

export const GRID = 20;
type Point = { x: number; y: number };

const leads = (inner: number) => `<path class="lead" d="M-40 0H${-inner}M${inner} 0H40"/>`;
const plus = `<path class="mark" d="M-41 -13h8M-37 -17v8"/>`;

const led = (glow: string, body: string, rim: string, shine: string) =>
  `${leads(12)}<circle data-live="glow" r="34" fill="${glow}" opacity="0"/><path d="M-12 -13H4a13 13 0 0 1 0 26H-12z" fill="${body}"/><path d="M-12 -16V16" stroke="${rim}" stroke-width="4"/><path d="M0 -7a8 8 0 0 1 9 5" stroke="${shine}" stroke-width="2" fill="none"/>${plus}`;

const BAND = ["#1a1a1a", "#7a4320", "#d0342c", "#ee7d22", "#f2d13c", "#3b9b4a", "#2f62c0", "#8a4bb8", "#8c8c8c", "#ffffff"];
/** Real resistors show their value as stripes: two digits, then how many zeros follow. */
function bands(ohms: number): string {
  let zeros = Math.floor(Math.log10(ohms)) - 1;
  let digits = Math.round(ohms / 10 ** zeros);
  if (digits > 99) [digits, zeros] = [10, zeros + 1];
  const scale = zeros === -1 ? "#c9a227" : zeros === -2 ? "#c0c0c0" : BAND[zeros];
  return [BAND[Math.floor(digits / 10)], BAND[digits % 10], scale, "#c9a227"]
    .map((color, i) => `<path d="M${[-15, -5, 5, 17][i]} -9v18" stroke="${color}" stroke-width="${i < 3 ? 5 : 3}"/>`).join("");
}

const SYMBOLS: Record<PartType, string> = {
  battery9: `${leads(28)}<rect x="-28" y="-17" width="56" height="34" rx="4" fill="#2b2f33"/><path d="M-28 -13a4 4 0 0 1 4-4h12v34h-12a4 4 0 0 1-4-4z" fill="#ff9a3d"/><text x="8" y="6" class="on-dark">9V</text>${plus}`,
  batteryAA: `${leads(28)}<rect x="-28" y="-7" width="4" height="14" fill="#d8d3c4"/><rect x="-24" y="-12" width="52" height="24" rx="4" fill="#3f6fb0"/><path d="M-24 -8a4 4 0 0 1 4-4h8v24h-8a4 4 0 0 1-4-4z" fill="#e8b84a"/><text x="8" y="5" class="on-dark small">1.5V</text>${plus}`,
  supply: `${leads(30)}<rect x="-30" y="-20" width="60" height="40" rx="5" fill="#e9e4d6"/><rect x="-22" y="-13" width="44" height="18" rx="2" fill="#17211f"/><text y="1" class="screen" data-live="setting"></text><circle cx="-12" cy="12" r="3" fill="#d9483b"/><circle cx="12" cy="12" r="3" fill="#2b2f33"/>${plus}`,
  board: `<path class="lead" d="M54 -20H60M54 0H60M54 20H60"/><rect x="-54" y="-34" width="108" height="68" rx="6" fill="#1f7a8c"/><rect x="-62" y="-22" width="26" height="20" rx="2" fill="#c9ccd0"/><rect x="-20" y="4" width="44" height="14" rx="2" fill="#17211f"/><text x="-4" y="-12" class="on-dark">Arduino</text><circle data-live="glow" cx="-28" cy="22" r="3" fill="#7dff9a" opacity="0.15"/><rect x="46" y="-27" width="8" height="54" fill="#17211f"/><g class="on-dark tiny end"><text x="43" y="-17">5V</text><text x="43" y="3">GND</text><text x="43" y="24">~9</text></g>`,
  ground: `<path class="lead" d="M0 0V8M-14 8H14M-9 13H9M-4 18H4"/>`,
  resistor: `${leads(26)}<rect x="-26" y="-9" width="52" height="18" rx="8" fill="#e3c99b"/>${bands(330)}`,
  pot: `${leads(26)}<rect x="-26" y="-9" width="52" height="18" rx="3" fill="#3f6fb0"/><path class="lead" d="M0 40V14"/><path data-live="wiper" d="M0 10l-6 9h12z" fill="#ff9a3d"/>`,
  capacitor: `${leads(6)}<path d="M-6 -16V16" stroke="#f4efe1" stroke-width="4"/><path d="M12 -16Q2 0 12 16" stroke="#f4efe1" stroke-width="4" fill="none"/>${plus}`,
  diode: `${leads(12)}<path d="M-12 -12V12L12 0z" fill="#2b2f33" stroke="#f4efe1" stroke-width="2"/><path d="M12 -12V12" stroke="#f4efe1" stroke-width="4"/>${plus}`,
  switch: `${leads(18)}<circle cx="-18" r="4" fill="#ff9a3d"/><circle cx="18" r="4" fill="#ff9a3d"/><path data-live="lever" d="M-18 0H18" stroke="#ff9a3d" stroke-width="5" stroke-linecap="round"/><rect x="-26" y="-24" width="52" height="32" fill="transparent"/>`,
  button: `${leads(18)}<rect x="-20" y="-16" width="40" height="32" rx="5" fill="#e9e4d6"/><circle data-live="cap" r="11" fill="#d9483b"/>`,
  fuse: `${leads(26)}<rect x="-26" y="-9" width="52" height="18" rx="4" fill="#cfe4e4" fill-opacity="0.5" stroke="#f4efe1" stroke-width="1.5"/><rect x="-26" y="-9" width="9" height="18" fill="#c9ccd0"/><rect x="17" y="-9" width="9" height="18" fill="#c9ccd0"/><path class="filament" d="M-17 0q8 -8 17 0t17 0" stroke="#ffd9a8" stroke-width="2" fill="none"/>`,
  led: led("#ff5a4a", "#e2503f", "#a8332a", "#ffc9c2"),
  ledYellow: led("#ffe14a", "#f0c419", "#b08a08", "#fff6cc"),
  ledGreen: led("#5dff6e", "#3fc452", "#23853a", "#d2ffd8"),
  ledBlue: led("#4a9bff", "#3d7bf0", "#2450ad", "#cfe0ff"),
  lamp: `${leads(16)}<circle data-live="glow" r="36" fill="#ffd66b" opacity="0"/><circle r="16" fill="#f7eccb"/><path class="filament" d="M-10 0l4 -6 4 12 4 -12 4 12 4 -6" stroke="#a86a1a" stroke-width="2" fill="none"/>`,
  motor: `${leads(20)}<circle r="20" fill="#c9ccd0"/><circle r="15" fill="#8f979d"/><g data-live="spin"><path d="M0 -13C6 -8 5 -3 0 0C-5 3 -6 8 0 13" stroke="#ff9a3d" stroke-width="6" stroke-linecap="round" fill="none"/></g><circle r="3" fill="#2b2f33"/>${plus}`,
  servo: `<path d="M-60 -20H-38" stroke="#8a5a34" stroke-width="4"/><path d="M-60 0H-38" stroke="#d9483b" stroke-width="4"/><path d="M-60 20H-38" stroke="#ff9a3d" stroke-width="4"/><rect x="-46" y="-12" width="98" height="24" rx="2" fill="#23539a"/><rect x="-38" y="-28" width="80" height="56" rx="4" fill="#2f6cc4"/><circle cx="18" r="17" fill="#23539a"/><g transform="translate(18 0)"><g data-live="horn"><rect x="-5" y="-32" width="10" height="38" rx="5" fill="#f4efe1"/><circle r="4" fill="#8f979d"/></g></g>`,
  buzzer: `${leads(17)}<circle r="17" fill="#17211f"/><circle r="4" fill="#8f979d"/><g data-live="glow" opacity="0" fill="none" stroke="#ff9a3d" stroke-width="2.5"><path d="M-8 -22a24 24 0 0 1 16 0M-11 -29a32 32 0 0 1 22 0"/></g>${plus}`,
  voltmeter: `${leads(22)}<rect x="-24" y="-23" width="48" height="46" rx="6" fill="#e8b84a"/><rect x="-21" y="-17" width="42" height="17" rx="2" fill="#17211f"/><text y="16" class="on-light">V</text>${plus}`,
  ammeter: `${leads(22)}<rect x="-24" y="-23" width="48" height="46" rx="6" fill="#e07b5a"/><rect x="-21" y="-17" width="42" height="17" rx="2" fill="#17211f"/><text y="16" class="on-light">A</text>${plus}`,
  junction: `<circle r="4.5" fill="#f4efe1"/>`,
};

export function symbol(type: PartType): string {
  return SYMBOLS[type];
}

function caption(p: Part): string {
  const spec = PARTS[p.type];
  if (p.type === "junction" || p.type === "ground") return "";
  if (p.type === "servo") return "Servo";
  if (p.type === "supply") return spec.name;
  if (p.type === "pot") return `${p.value}% of 10 kΩ`;
  return spec.edit ? format(p.value, spec.edit.unit) : spec.name;
}

export function drawPart(p: Part, joined: Set<string>, selected: boolean): string {
  const spec = PARTS[p.type];
  const [hw, hh] = p.rot % 2 ? [spec.half[1], spec.half[0]] : spec.half;
  const [bw, bh] = [spec.half[0] * GRID + 6, spec.half[1] * GRID + 6];
  const turn = p.rot * 90;
  const pins = spec.pins.map((pin, i) => {
    const on = joined.has(`${p.id}:${i}`);
    return `<g class="pin ${on ? "joined" : ""}" data-pin="${i}" transform="translate(${pin.x * GRID} ${pin.y * GRID})"><circle r="11" class="hit"/><circle r="4.5" class="dot"/><title>${pin.name}</title></g>`;
  }).join("");
  const label = caption(p);
  const vertical = p.rot % 2 === 1;
  const text = label && (vertical
    ? `<text class="label left" x="${hw * GRID + 8}" y="4">${label}</text>`
    : `<text class="label" y="${hh * GRID + 17}">${label}</text>`);
  // Meter numbers stay the right way up however the meter is turned.
  const upright = p.type === "voltmeter" || p.type === "ammeter"
    ? `<g transform="rotate(${turn})"><g transform="translate(0 -4) rotate(${-turn})"><text class="screen meter" data-live="readout">--</text></g></g>` : "";
  return `<g class="part ${selected ? "selected" : ""} ${p.broken ? "broken" : ""}" data-part="${p.id}" transform="translate(${p.x * GRID} ${p.y * GRID})">
    <g transform="rotate(${turn})"><rect class="grab" x="${-bw}" y="${-bh}" width="${bw * 2}" height="${bh * 2}" rx="8"/><g class="symbol">${SYMBOLS[p.type]}${p.type === "resistor" ? `<rect x="-19" y="-9" width="42" height="18" fill="#e3c99b"/>${bands(p.value)}` : ""}</g>${p.broken ? `<g class="scorch"><circle r="17"/><path d="M-9 -9L9 9M9 -9L-9 9"/></g>` : ""}</g>${upright}${text}
    <g transform="rotate(${turn})">${pins}</g></g>`;
}

/**
 * Lays out every wire with right angles. Wires that are not electrically joined
 * must never lie on top of each other, because they would look connected.
 */
export function routeAll(c: Circuit): Map<string, Point[]> {
  const out = new Map<string, Point[]>();
  const nets = findNets(c);
  const placed: { path: Point[]; net: string }[] = [];
  for (const w of c.wires) {
    const pa = c.parts.find((p) => p.id === w.a.part)!, pb = c.parts.find((p) => p.id === w.b.part)!;
    const net = nets.get(key(w.a))!;
    const path = routeBetween(c, pinPosition(pa, w.a.pin), exit(pa, w.a.pin), pinPosition(pb, w.b.pin), exit(pb, w.b.pin), placed, net, nets);
    placed.push({ path, net });
    out.set(w.id, path);
  }
  return out;
}

const key = (r: PinRef) => `${r.part}:${r.pin}`;

/** Groups pins that are joined by wires. Pins in the same group share a name. */
function findNets(c: Circuit): Map<string, string> {
  const nets = new Map<string, string>();
  for (const p of c.parts) PARTS[p.type].pins.forEach((_, i) => nets.set(`${p.id}:${i}`, p.type === "ground" ? "ground" : `${p.id}:${i}`));
  for (const w of c.wires) {
    const keep = nets.get(key(w.a))!, drop = nets.get(key(w.b))!;
    if (keep !== drop) for (const [k, v] of nets) if (v === drop) nets.set(k, keep);
  }
  return nets;
}

/** Red for +, blue for − and ground, violet for signals, yellow for anything in between. */
export function wireColors(c: Circuit): Map<string, "plus" | "minus" | "signal" | ""> {
  const nets = findNets(c);
  const roles = new Map<string, Set<"plus" | "minus" | "signal">>();
  for (const p of c.parts) {
    const names = p.type === "board" ? (["plus", "minus", "signal"] as const)
      : p.type === "ground" ? (["minus"] as const)
      : p.type === "battery9" || p.type === "batteryAA" || p.type === "supply" ? (["plus", "minus"] as const) : [];
    names.forEach((role, i) => {
      const net = nets.get(`${p.id}:${i}`)!;
      roles.set(net, (roles.get(net) ?? new Set()).add(role));
    });
  }
  return new Map(c.wires.map((w) => {
    const r = [...(roles.get(nets.get(key(w.a))!) ?? [])];
    return [w.id, r.length === 1 ? r[0] : ""];
  }));
}

/** The direction a wire should leave a pin in, pointing away from its part. */
function exit(p: Part, pin: number): Point {
  const at = pinPosition(p, pin);
  const dx = at.x - p.x, dy = at.y - p.y;
  if (!dx && !dy) return { x: 0, y: 0 };
  // The board and servo have all their pins along one side.
  if (PARTS[p.type].half[0] > 2) return p.rot % 2 ? { x: 0, y: Math.sign(dy) } : { x: Math.sign(dx), y: 0 };
  return { x: Math.sign(dx), y: Math.sign(dy) };
}

export function routeBetween(
  c: Circuit, from: Point, outA: Point, to: Point, outB: Point,
  placed: { path: Point[]; net: string }[] = [], net = "", nets = new Map<string, string>(),
): Point[] {
  const s = { x: from.x + outA.x, y: from.y + outA.y }, e = { x: to.x + outB.x, y: to.y + outB.y };
  const direct = [[from, { x: to.x, y: from.y }, to], [from, { x: from.x, y: to.y }, to]];
  const options: Point[][] = [[{ x: e.x, y: s.y }], [{ x: s.x, y: e.y }]];
  const xs = new Set([Math.round((s.x + e.x) / 2)]), ys = new Set([Math.round((s.y + e.y) / 2)]);
  for (let d = -5; d <= 5; d++) {
    xs.add(s.x + d).add(e.x + d);
    ys.add(s.y + d).add(e.y + d);
  }
  for (const x of xs) options.push([{ x, y: s.y }, { x, y: e.y }]);
  for (const y of ys) options.push([{ x: s.x, y }, { x: e.x, y }]);

  const boxes = c.parts.filter((p) => p.type !== "junction").map((p) => {
    const [w, h] = p.rot % 2 ? [...PARTS[p.type].half].reverse() : PARTS[p.type].half;
    return { l: p.x - w, r: p.x + w, t: p.y - h, b: p.y + h };
  });
  const foreign = net ? c.parts.flatMap((p) => PARTS[p.type].pins.map((_, i) => ({ net: nets.get(`${p.id}:${i}`), at: pinPosition(p, i) }))).filter((q) => q.net !== net) : [];
  const others = placed.filter((o) => o.net !== net);

  let best: Point[] = [from, to], bestCost = Infinity;
  for (const raw of [...direct, ...options.map((o) => [from, s, ...o, e, to])]) {
    let cost = doublesBack(raw) ? 80 : 0;
    const path = simplify(raw);
    cost += path.length * 1.5;
    for (let i = 1; i < path.length && cost < bestCost; i++) {
      const p = path[i - 1], q = path[i];
      const [l, r, t, b] = [Math.min(p.x, q.x), Math.max(p.x, q.x), Math.min(p.y, q.y), Math.max(p.y, q.y)];
      cost += r - l + b - t;
      for (const k of boxes) if (r > k.l && l < k.r && b > k.t && t < k.b) cost += 60;
      for (const f of foreign) if (f.at.x >= l && f.at.x <= r && f.at.y >= t && f.at.y <= b) cost += 100;
      for (const other of others) for (let j = 1; j < other.path.length; j++) {
        const u = other.path[j - 1], v = other.path[j];
        const w = Math.min(r, Math.max(u.x, v.x)) - Math.max(l, Math.min(u.x, v.x));
        const h = Math.min(b, Math.max(u.y, v.y)) - Math.max(t, Math.min(u.y, v.y));
        if (w < 0 || h < 0) continue;
        // Lying along another wire is misleading. Simply crossing it is fine.
        const parallel = (u.x === v.x) === (p.x === q.x);
        cost += parallel ? 100 : 2;
      }
    }
    if (cost < bestCost) [best, bestCost] = [path, cost];
  }
  return best;
}

function doublesBack(points: Point[]): boolean {
  let before: Point | null = null;
  for (let i = 1; i < points.length; i++) {
    const step = { x: Math.sign(points[i].x - points[i - 1].x), y: Math.sign(points[i].y - points[i - 1].y) };
    if (!step.x && !step.y) continue;
    if (before && step.x === -before.x && step.y === -before.y) return true;
    before = step;
  }
  return false;
}

function simplify(points: Point[]): Point[] {
  const out: Point[] = [];
  for (const p of points) {
    const last = out[out.length - 1], before = out[out.length - 2];
    if (last && last.x === p.x && last.y === p.y) continue;
    if (before && ((before.x === last.x && last.x === p.x) || (before.y === last.y && last.y === p.y))) out.pop();
    out.push(p);
  }
  return out;
}

export function pathData(points: Point[]): string {
  return points.map((p, i) => `${i ? "L" : "M"}${p.x * GRID} ${p.y * GRID}`).join("");
}
