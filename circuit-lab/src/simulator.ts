/**
 * Works out the volts and amps everywhere in the circuit, many times a second.
 *
 * Every part becomes one or more "branches" obeying  current = g * volts + i0.
 * Kirchhoff's current law (what flows into a point flows out again) then gives
 * one equation per connection point, which `solve` answers. LEDs and diodes are
 * curved rather than straight, so those are refined by repeating the solve.
 */
import { LED_VOLTS, PARTS, type Circuit, type Part, type PartType, type PinRef } from "./parts";

export interface Reading { volts: number; amps: number; watts: number; stress: number }
export interface SimEvent {
  id: string;
  kind: "boom" | "fuse" | "trip" | "damage";
  title: string;
  why: string;
  fix: string;
}

interface Branch { a: number; b: number; g: number; i0: number; curve?: Curve; owner: string }
interface Curve { drop: number; slope: number; series: number }

const WIRE_OHMS = 0.01;
const WIRE_MAX_AMPS = 10;
/** A servo's signal input is made for about 5 V. Above this it is being damaged. */
const SIGNAL_MAX_VOLTS = 7;
const LEAK = 1e-9;
const ledCurve = (type: PartType): Curve => ({ drop: LED_VOLTS[type]!, slope: 0.1, series: 8 });
const DIODE: Curve = { drop: 0.7, slope: 0.05, series: 0.1 };

/** Amps through an LED or diode at a given voltage, and how fast that changes. */
export function curveCurrent(c: Curve, volts: number): { amps: number; g: number } {
  if (volts <= 0) return { amps: volts * LEAK, g: LEAK };
  const sat = 0.02 / Math.exp((c.drop - 0.02 * c.series) / c.slope);
  let inner = Math.min(volts, c.slope * Math.log(volts / (c.series * sat) + 1));
  for (let i = 0; i < 40; i++) {
    const e = sat * Math.exp(inner / c.slope);
    const step = (inner + c.series * (e - sat) - volts) / (1 + (c.series * e) / c.slope);
    inner -= step;
    if (Math.abs(step) < 1e-12) break;
  }
  const e = sat * Math.exp(inner / c.slope);
  return { amps: e - sat + volts * LEAK, g: 1 / (c.series + c.slope / e) + LEAK };
}

/** Gaussian elimination with pivoting. Overwrites its inputs. */
export function solve(m: Float64Array[], rhs: Float64Array): Float64Array {
  const n = rhs.length;
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let r = col + 1; r < n; r++) if (Math.abs(m[r][col]) > Math.abs(m[pivot][col])) pivot = r;
    [m[col], m[pivot]] = [m[pivot], m[col]];
    [rhs[col], rhs[pivot]] = [rhs[pivot], rhs[col]];
    for (let r = col + 1; r < n; r++) {
      const f = m[r][col] / m[col][col];
      if (f === 0) continue;
      for (let c = col; c < n; c++) m[r][c] -= f * m[col][c];
      rhs[r] -= f * rhs[col];
    }
  }
  for (let r = n - 1; r >= 0; r--) {
    for (let c = r + 1; c < n; c++) rhs[r] -= m[r][c] * rhs[c];
    rhs[r] /= m[r][r];
  }
  return rhs;
}

export class Simulator {
  readings = new Map<string, Reading>();
  /** 0 is cool, 1 is destroyed. */
  heat = new Map<string, number>();
  /** Boards whose USB protection has cut the power. */
  tripped = new Set<string>();
  /** Servos currently receiving power and a usable signal. */
  moving = new Set<string>();
  /** Servos hurt by too many volts on the signal wire, and how many. They can still move. */
  damaged = new Map<string, number>();
  time = 0;

  private index = new Map<string, number>();
  private volts: Float64Array = new Float64Array(0);
  private charge = new Map<string, number>();
  /** Seconds each servo has had too many volts on its signal wire. */
  private strain = new Map<string, number>();

  constructor(private circuit: Circuit) {
    for (const p of circuit.parts)
      PARTS[p.type].pins.forEach((_, i) => this.index.set(`${p.id}:${i}`, this.index.size));
    this.volts = new Float64Array(this.index.size);
  }

  voltsAt(ref: PinRef): number {
    return this.volts[this.index.get(`${ref.part}:${ref.pin}`) ?? -1] ?? 0;
  }

  private branches(dt: number): Branch[] {
    const out: Branch[] = [];
    for (const p of this.circuit.parts) {
      if (p.broken) continue;
      const pin = (i: number) => this.index.get(`${p.id}:${i}`)!;
      const add = (a: number, b: number, ohms: number, push = 0) =>
        out.push({ a: pin(a), b: pin(b), g: 1 / ohms, i0: -push / ohms, owner: p.id });
      const curved = (curve: Curve) =>
        out.push({ a: pin(0), b: pin(1), g: 0, i0: 0, curve, owner: p.id });
      switch (p.type) {
        case "battery9": add(0, 1, 1.5, 9); break;
        case "batteryAA": add(0, 1, 0.2, 1.5); break;
        case "supply": add(0, 1, 0.05, p.value); break;
        case "board":
          if (this.tripped.has(p.id)) break;
          add(0, 1, 0.2, 5);
          add(2, 1, 25, 5);
          break;
        case "ground": out.push({ a: pin(0), b: -1, g: 1000, i0: 0, owner: p.id }); break;
        case "resistor": add(0, 1, Math.max(0.1, p.value)); break;
        case "pot":
          add(0, 2, Math.max(1, 100 * p.value));
          add(2, 1, Math.max(1, 100 * (100 - p.value)));
          break;
        case "capacitor": {
          const g = (p.value * 1e-6) / dt;
          out.push({ a: pin(0), b: pin(1), g, i0: -g * (this.charge.get(p.id) ?? 0), owner: p.id });
          break;
        }
        case "diode": curved(DIODE); break;
        case "led": case "ledYellow": case "ledGreen": case "ledBlue": curved(ledCurve(p.type)); break;
        case "switch":
        case "button": if (p.closed) add(0, 1, 0.01); break;
        case "fuse": add(0, 1, 0.05); break;
        case "lamp": add(0, 1, 60); break;
        case "motor": add(0, 1, 30); break;
        case "buzzer": add(0, 1, 400); break;
        case "servo":
          // About 0.01 A resting, 0.15 A moving freely and 0.6 A at full load.
          add(1, 0, this.moving.has(p.id) ? 5 / (0.15 + 0.0045 * p.value) : 500);
          add(2, 0, 100_000);
          break;
        case "voltmeter": add(0, 1, 10_000_000); break;
        case "ammeter": add(0, 1, 0.02); break;
        case "junction": break;
      }
    }
    for (const w of this.circuit.wires) {
      const a = this.index.get(`${w.a.part}:${w.a.pin}`);
      const b = this.index.get(`${w.b.part}:${w.b.pin}`);
      if (w.broken || a === undefined || b === undefined) continue;
      out.push({ a, b, g: 1 / WIRE_OHMS, i0: 0, owner: w.id });
    }
    return out;
  }

  step(dt: number): SimEvent[] {
    this.time += dt;
    const n = this.index.size;
    const branches = this.branches(dt);
    const across = (br: Branch) => this.volts[br.a] - (br.b < 0 ? 0 : this.volts[br.b]);
    const curved = branches.some((b) => b.curve);

    for (let pass = 0; pass < (curved ? 60 : 1); pass++) {
      const m = Array.from({ length: n }, () => new Float64Array(n));
      const rhs = new Float64Array(n);
      for (let i = 0; i < n; i++) m[i][i] = LEAK;
      for (const br of branches) {
        if (br.curve) {
          const v = across(br);
          const { amps, g } = curveCurrent(br.curve, v);
          br.g = g;
          br.i0 = amps - g * v;
        }
        m[br.a][br.a] += br.g;
        rhs[br.a] -= br.i0;
        if (br.b >= 0) {
          m[br.b][br.b] += br.g;
          m[br.a][br.b] -= br.g;
          m[br.b][br.a] -= br.g;
          rhs[br.b] += br.i0;
        }
      }
      const next = solve(m, rhs);
      let change = 0;
      for (let i = 0; i < n; i++) change = Math.max(change, Math.abs(next[i] - this.volts[i]));
      this.volts = next;
      if (change < 1e-6) break;
    }

    const flows = new Map<string, { volts: number; amps: number }[]>();
    for (const br of branches) {
      const volts = across(br);
      const list = flows.get(br.owner) ?? [];
      list.push({ volts, amps: br.g * volts + br.i0 });
      flows.set(br.owner, list);
    }

    const events: SimEvent[] = [];
    this.readings.clear();
    for (const p of this.circuit.parts) {
      const f = flows.get(p.id) ?? [];
      const main = f[0] ?? { volts: this.openVolts(p), amps: 0 };
      const watts = f.reduce((sum, x) => sum + Math.abs(x.volts * x.amps), 0);
      const stress = p.broken ? 0 : stressOf(p, f, watts);
      this.readings.set(p.id, { ...main, watts, stress });
      if (p.type === "capacitor") this.charge.set(p.id, main.volts);
      if (p.type === "servo") {
        const signal = p.broken ? 0 : f[1]?.volts ?? 0;
        const alive = !p.broken && main.volts > 4 && signal > 2.5;
        if (alive) this.moving.add(p.id); else this.moving.delete(p.id);
        const strain = signal > SIGNAL_MAX_VOLTS ? (this.strain.get(p.id) ?? 0) + dt : 0;
        this.strain.set(p.id, strain);
        if (strain > 0.7 && !this.damaged.has(p.id)) {
          this.damaged.set(p.id, signal);
          events.push({
            id: p.id, kind: "damage", title: "The servo is being damaged",
            why: `Its signal wire is at ${signal.toFixed(0)} V compared with its brown wire, but it is made for about 5 V.${alive ? " It still moves for now, so moving does not prove the wiring is right." : ""}`,
            fix: "Join the board's GND to the supply's − or the servo's brown wire, never to +.",
          });
        }
      }
      if (this.warm(p.id, stress, dt)) events.push(this.fail(p, f));
    }
    for (const w of this.circuit.wires) {
      const main = flows.get(w.id)?.[0] ?? { volts: 0, amps: 0 };
      const stress = Math.abs(main.amps) / WIRE_MAX_AMPS;
      this.readings.set(w.id, { ...main, watts: Math.abs(main.volts * main.amps), stress });
      if (this.warm(w.id, stress, dt)) {
        w.broken = true;
        events.push({
          id: w.id, kind: "boom", title: "Wire melted",
          why: `${Math.abs(main.amps).toFixed(0)} A went through a wire made for ${WIRE_MAX_AMPS} A.`,
          fix: "Look for a path from + to − with nothing in between to slow the current down.",
        });
      }
    }
    return events;
  }

  private openVolts(p: Part): number {
    return PARTS[p.type].pins.length < 2 ? 0
      : this.voltsAt({ part: p.id, pin: 0 }) - this.voltsAt({ part: p.id, pin: 1 });
  }

  /** Heats an overloaded part, cools the rest. True when it has just failed. */
  private warm(id: string, stress: number, dt: number): boolean {
    const now = this.heat.get(id) ?? 0;
    const next = stress > 1 ? now + dt * Math.min(4, 0.6 + (stress - 1) * 1.5) : Math.max(0, now - dt * 0.8);
    this.heat.set(id, Math.min(1, next));
    return now < 1 && next >= 1;
  }

  private fail(p: Part, f: { volts: number; amps: number }[]): SimEvent {
    const v = f[0].volts;
    const amps = Math.abs(f[0].amps);
    const name = PARTS[p.type].name;
    const boom = (why: string, fix: string, title = `${name} blew up`): SimEvent =>
      ({ id: p.id, kind: "boom", title, why, fix });

    if (p.type === "board" && Math.abs(v) < 5.6 && Math.abs(f[1].amps) <= 0.04 && f[0].amps < 0) {
      this.tripped.add(p.id);
      this.heat.set(p.id, 0);
      return {
        id: p.id, kind: "trip", title: "The board switched itself off",
        why: `Your circuit asked for ${amps.toFixed(2)} A, but USB only allows about 0.5 A.`,
        fix: "Give motors and servos their own power supply, and join its ground to the board's GND.",
      };
    }
    p.broken = true;
    switch (p.type) {
      case "fuse":
        return {
          id: p.id, kind: "fuse", title: "The fuse did its job",
          why: `${amps.toFixed(2)} A went through a ${p.value} A fuse, so it melted and cut the power.`,
          fix: "Find out why so much current was flowing before you fit a new one.",
        };
      case "battery9": case "batteryAA": case "supply":
        return boom(`It was forced to deliver ${amps.toFixed(1)} A. That is a short circuit, or close to one.`,
          "Make sure every path from + to − goes through something that uses power.");
      case "board":
        return Math.abs(f[1].amps) > 0.04
          ? boom(`Pin ~9 had to handle ${Math.abs(f[1].amps * 1000).toFixed(0)} mA, but its limit is 40 mA.`,
            "Use pin ~9 for signals only, and add a resistor if it drives an LED.")
          : boom("Another power source pushed current backwards into its 5V pin.",
            "Join only the grounds of two power sources, not their + sides.");
      case "led": case "ledYellow": case "ledGreen": case "ledBlue":
        return boom(`${(amps * 1000).toFixed(0)} mA went through it. It is comfortable at 20 mA.`,
          "Put a resistor in the same loop. For 5 V try 220 Ω, and for 9 V try 470 Ω.", `${name} popped`);
      case "resistor": case "pot":
        return boom(`It had to turn ${f.reduce((s, x) => s + Math.abs(x.volts * x.amps), 0).toFixed(2)} W into heat, but it can only handle 0.25 W.`,
          "Use more ohms, or fewer volts.", `${name} burned`);
      case "capacitor":
        return v < 0
          ? boom("It was connected backwards.", "Turn it round so its + side faces the power supply's +.", "Capacitor popped")
          : boom(`It had ${v.toFixed(1)} V across it, but it is rated for 16 V.`, "Lower the voltage.", "Capacitor popped");
      case "servo":
        return v < 0
          ? boom("Red and brown were swapped, so power went through it backwards.", "Red goes to +, brown goes to − or GND.")
          : boom(`It got ${v.toFixed(1)} V. This servo is made for 4.5 to 6 V.`, "Use a 5 V supply.");
      case "diode": case "switch": case "button": case "ammeter":
        return boom(`${amps.toFixed(1)} A went through it, which is too much.`, "Add something to the loop that limits the current.");
      default:
        return boom(`It had ${Math.abs(v).toFixed(1)} V across it, which is too much.`, "Lower the voltage.");
    }
  }
}

/** How hard a part is being pushed. Above 1 it starts to overheat. */
function stressOf(p: Part, f: { volts: number; amps: number }[], watts: number): number {
  if (!f.length) return 0;
  const v = f[0].volts;
  const amps = Math.abs(f[0].amps);
  switch (p.type) {
    case "battery9": return amps / 2;
    case "batteryAA": return amps / 3;
    case "supply": return amps / 4;
    case "board": return Math.max(amps / 0.5, Math.abs(f[1].amps) / 0.04);
    case "resistor": case "pot": return watts / 0.2501;
    case "capacitor": return v < 0 ? -v / 1 : v / 16;
    case "diode": return amps / 1;
    case "switch": case "button": return amps / 6;
    case "fuse": return amps / p.value;
    case "led": case "ledYellow": case "ledGreen": case "ledBlue": return amps / 0.03;
    case "lamp": case "motor": return Math.abs(v) / 12;
    case "buzzer": return Math.abs(v) / 15;
    case "servo": return v < 0 ? -v / 1 : v / 7;
    case "ammeter": return amps / 10;
    default: return 0;
  }
}

/** Plain-language observations about a running circuit that has not failed. */
export function explain(circuit: Circuit, sim: Simulator): string[] {
  const notes: string[] = [];
  const sources = circuit.parts.filter((p) => ["battery9", "batteryAA", "supply", "board"].includes(p.type));
  if (!sources.length) return ["There is no power source yet. Drag in a battery, a power supply or the board."];
  if (sources.every((s) => s.broken || sim.tripped.has(s.id))) return ["Nothing is providing power any more."];

  for (const p of circuit.parts) {
    const r = sim.readings.get(p.id);
    if (!r || p.broken) continue;
    if (p.type in LED_VOLTS && r.volts < -0.5) notes.push("An LED is backwards, so no current gets through. Rotate it so + faces the power source's +.");
    else if (p.type in LED_VOLTS && r.amps > 1e-6 && r.amps < 0.001)
      notes.push(`A ${PARTS[p.type].name.replace(/^[A-Z]/, (c) => c.toLowerCase())} is getting too little current to see. It uses up about ${LED_VOLTS[p.type]} V, so give it more volts than that, or try a smaller resistor.`);
    if (p.type === "servo" && r.volts > 1 && r.volts < 4) notes.push(`A servo only gets ${r.volts.toFixed(1)} V. It needs at least 4.5 V.`);
    if (p.type === "servo" && r.volts >= 4 && !sim.moving.has(p.id))
      notes.push("A servo has power but no signal. Connect orange to pin ~9, and make sure the servo and the board share a ground.");
    if (sim.damaged.has(p.id)) notes.push("A servo is being damaged by too many volts on its signal wire. A real one could twitch, stop listening or fail later.");
    if (p.type === "ammeter" && Math.abs(r.amps) < 1e-6) notes.push("An ammeter reads zero. It has to be part of a complete loop.");
  }
  const flowing = sources.some((s) => Math.abs(sim.readings.get(s.id)?.amps ?? 0) > 1e-5);
  if (!flowing && !notes.length)
    notes.push("No current is flowing. Trace the path from + to −: it must be one unbroken loop, with any switch closed.");
  if (flowing && !notes.length) notes.push("Current is flowing. Select a part to see its volts, amps and watts.");
  return [...new Set(notes)];
}
