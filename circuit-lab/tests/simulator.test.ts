import { describe, expect, it } from "vitest";
import { example } from "../src/examples";
import { PARTS, pinPosition, type Circuit, type Part, type PartType } from "../src/parts";
import { explain, Simulator } from "../src/simulator";

const part = (id: string, type: PartType, value = PARTS[type].value, extra: Partial<Part> = {}): Part =>
  ({ id, type, x: 0, y: 0, rot: 0, value, ...extra });
const circuit = (parts: Part[], ...links: [string, string][]): Circuit => ({
  parts,
  wires: links.map(([a, b], i) => {
    const ref = (s: string) => ({ part: s.split(".")[0], pin: Number(s.split(".")[1]) });
    return { id: `w${i}`, a: ref(a), b: ref(b) };
  }),
});
function run(c: Circuit, seconds = 3) {
  const sim = new Simulator(c);
  const events = [];
  for (let i = 0; i < seconds * 60; i++) events.push(...sim.step(1 / 60));
  return { sim, events };
}

describe("circuit math", () => {
  it("follows Ohm's law", () => {
    const { sim } = run(circuit([part("s", "supply", 5), part("r", "resistor", 1000)], ["s.0", "r.0"], ["r.1", "s.1"]));
    expect(sim.readings.get("r")!.amps).toBeCloseTo(0.005, 5);
  });
  it("adds resistors in a row and splits volts between them", () => {
    const { sim } = run(circuit([part("s", "supply", 9), part("a", "resistor", 1000), part("b", "resistor", 2000)],
      ["s.0", "a.0"], ["a.1", "b.0"], ["b.1", "s.1"]));
    expect(sim.readings.get("a")!.volts).toBeCloseTo(3, 2);
    expect(sim.readings.get("b")!.volts).toBeCloseTo(6, 2);
  });
  it("shares current between parallel resistors", () => {
    const { sim } = run(circuit([part("s", "supply", 5), part("a", "resistor", 1000), part("b", "resistor", 500)],
      ["s.0", "a.0"], ["s.0", "b.0"], ["a.1", "s.1"], ["b.1", "s.1"]));
    expect(sim.readings.get("s")!.amps).toBeCloseTo(-0.015, 4);
  });
  it("adds batteries end to end", () => {
    const { sim } = run(circuit([part("a", "batteryAA"), part("b", "batteryAA"), part("v", "voltmeter")],
      ["a.1", "b.0"], ["a.0", "v.0"], ["b.1", "v.1"]));
    expect(sim.readings.get("v")!.volts).toBeCloseTo(3, 3);
  });
  it("charges a capacitor to 63% after one time constant", () => {
    const { sim } = run(circuit([part("s", "supply", 10), part("r", "resistor", 1000), part("c", "capacitor", 1000)],
      ["s.0", "r.0"], ["r.1", "c.0"], ["c.1", "s.1"]), 1);
    expect(sim.readings.get("c")!.volts).toBeGreaterThan(6.2);
    expect(sim.readings.get("c")!.volts).toBeLessThan(6.45);
  });
  it("treats separate ground symbols as joined", () => {
    const { sim } = run(circuit([part("s", "supply", 5), part("r", "resistor", 1000), part("g", "ground"), part("h", "ground")],
      ["s.0", "r.0"], ["r.1", "g.0"], ["s.1", "h.0"]));
    expect(sim.readings.get("r")!.amps).toBeCloseTo(0.005, 4);
  });
  it("stops at an open switch", () => {
    const { sim } = run(circuit([part("s", "supply", 5), part("w", "switch"), part("r", "resistor", 1000)],
      ["s.0", "w.0"], ["w.1", "r.0"], ["r.1", "s.1"]));
    expect(Math.abs(sim.readings.get("r")!.amps)).toBeLessThan(1e-6);
  });
});

describe("things going wrong", () => {
  const ledLoop = (volts: number, ohms: number, flip = false) => circuit(
    [part("s", "supply", volts), part("r", "resistor", ohms), part("l", "led")],
    ["s.0", "r.0"], ["r.1", flip ? "l.1" : "l.0"], [flip ? "l.0" : "l.1", "s.1"]);

  it("gives blue and green LEDs less current than red, because they use up more volts", () => {
    const amps = (type: PartType) => {
      const c = ledLoop(5, 220);
      c.parts[2].type = type;
      const { sim, events } = run(c);
      expect(events).toEqual([]);
      return sim.readings.get("l")!.amps;
    };
    const [red, yellow, green, blue] = (["led", "ledYellow", "ledGreen", "ledBlue"] as const).map(amps);
    expect(red).toBeGreaterThan(yellow);
    expect(yellow).toBeGreaterThan(green);
    expect(green).toBeGreaterThan(blue);
    expect(blue).toBeCloseTo((5 - 3.2) / 220, 2);
  });
  it("pops every colour of LED without a resistor", () => {
    for (const type of ["led", "ledYellow", "ledGreen", "ledBlue"] as const) {
      const { events } = run(circuit([part("s", "supply", 5), part("l", type)], ["s.0", "l.0"], ["l.1", "s.1"]));
      expect(events.map((e) => e.title)).toEqual([`${PARTS[type].name} popped`]);
    }
  });
  it("lights an LED safely with a resistor", () => {
    const { sim, events } = run(ledLoop(5, 220));
    expect(events).toEqual([]);
    expect(sim.readings.get("l")!.amps).toBeGreaterThan(0.01);
    expect(sim.readings.get("l")!.amps).toBeLessThan(0.02);
  });
  it("blocks a backwards LED without breaking it", () => {
    const c = ledLoop(5, 220, true);
    const { sim, events } = run(c);
    expect(events).toEqual([]);
    expect(explain(c, sim)[0]).toMatch(/backwards/);
  });
  it("pops an LED with no resistor", () => {
    const { events } = run(example("ex2-led-no-resistor"));
    expect(events.map((e) => e.id)).toEqual(["led"]);
  });
  it("blows up a shorted battery", () => {
    const { events } = run(example("ex3-short-circuit"));
    expect(events[0]).toMatchObject({ id: "bat", kind: "boom" });
  });
  it("lets a fuse save the battery", () => {
    const { events } = run(circuit([part("s", "battery9"), part("f", "fuse", 0.5)], ["s.0", "f.0"], ["f.1", "s.1"]));
    expect(events.map((e) => [e.id, e.kind])).toEqual([["f", "fuse"]]);
  });
  it("shorts the battery through an ammeter but not a voltmeter", () => {
    const across = (t: PartType) => run(circuit([part("s", "battery9"), part("m", t)], ["s.0", "m.0"], ["m.1", "s.1"])).events;
    expect(across("ammeter")[0].id).toBe("s");
    expect(across("voltmeter")).toEqual([]);
  });
  it("pops a backwards capacitor", () => {
    const { events } = run(circuit([part("s", "supply", 5), part("c", "capacitor")], ["s.0", "c.1"], ["c.0", "s.1"]));
    expect(events[0]).toMatchObject({ id: "c" });
    expect(events[0].why).toMatch(/backwards/);
  });
});

describe("servos", () => {
  it("moves with its own supply and a shared ground", () => {
    const { sim, events } = run(example("ex4-run-a-servo"));
    expect(events).toEqual([]);
    expect(sim.moving.has("s")).toBe(true);
  });
  it("does not move without a shared ground", () => {
    const c = example("ex5-why-wont-it-move");
    const { sim, events } = run(c);
    expect(events).toEqual([]);
    expect(sim.moving.has("s")).toBe(false);
    expect(explain(c, sim)[0]).toMatch(/share a ground/);
  });
  const onUsb = (load: number) => circuit([part("b", "board"), part("s", "servo", load)],
    ["b.0", "s.1"], ["b.1", "s.0"], ["b.2", "s.2"]);
  it("runs one light servo from USB", () => expect(run(onUsb(0)).events).toEqual([]));
  it("trips USB when the servo works hard", () => expect(run(onUsb(100)).events[0].kind).toBe("trip"));
  const groundedTo = (pin: number, volts = 5) => {
    const c = example("ex5-why-wont-it-move");
    c.parts.find((p) => p.id === "ps")!.value = volts;
    c.wires.push({ id: "extra", a: { part: "board", pin: 1 }, b: { part: "ps", pin } });
    return { c, ...run(c) };
  };
  it("is damaged but still moves when the board's GND is joined to the supply's +", () => {
    const { c, sim, events } = groundedTo(0);
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ id: "s", kind: "damage" });
    expect(events[0].why).toMatch(/10 V/);
    expect(sim.moving.has("s")).toBe(true);
    expect(c.parts.some((p) => p.broken)).toBe(false);
    expect(explain(c, sim).join()).toMatch(/being damaged/);
  });
  it("is not damaged when the grounds are joined at the supply's −", () => {
    for (const volts of [5, 6]) {
      const { sim, events } = groundedTo(1, volts);
      expect(events).toEqual([]);
      expect(sim.damaged.size).toBe(0);
      expect(sim.moving.has("s")).toBe(true);
    }
  });
  it("burns when power is reversed or too high", () => {
    const wired = (v: number, plus: number) => run(circuit([part("p", "supply", v), part("s", "servo")],
      ["p.0", `s.${plus}`], ["p.1", `s.${1 - plus}`])).events[0];
    expect(wired(5, 0)).toMatchObject({ id: "s", kind: "boom" });
    expect(wired(12, 1)).toMatchObject({ id: "s", kind: "boom" });
  });
});

it("runs the LED example once its switch is closed", () => {
  const c = example("ex1-light-an-led");
  c.parts.find((p) => p.type === "switch")!.closed = true;
  const { sim, events } = run(c);
  expect(events).toEqual([]);
  expect(sim.readings.get("led")!.amps).toBeGreaterThan(0.01);
});

it("stays fast with a big circuit", () => {
  const parts = [part("s", "supply", 5)];
  const links: [string, string][] = [];
  for (let i = 0; i < 20; i++) {
    parts.push(part(`r${i}`, "resistor", 1000), part(`l${i}`, "led"));
    links.push(["s.0", `r${i}.0`], [`r${i}.1`, `l${i}.0`], [`l${i}.1`, "s.1"]);
  }
  const start = performance.now();
  run(circuit(parts, ...links), 1);
  expect(performance.now() - start).toBeLessThan(1000);
});

it("turns pins with the part", () => {
  expect(pinPosition(part("a", "resistor", 1, { rot: 1 }), 0)).toEqual({ x: 0, y: -2 });
});
