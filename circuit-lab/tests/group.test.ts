import { expect, it } from "vitest";
import { copyGroup, inBox, placeGroup } from "../src/group";
import type { Circuit, Part, PartType } from "../src/parts";

const part = (id: string, type: PartType, x: number, y: number, more: Partial<Part> = {}): Part => ({ id, type, x, y, rot: 0, value: 0, ...more });
const circuit = (): Circuit => ({
  parts: [part("bat", "battery9", 0, 0), part("res", "resistor", 10, 0, { broken: true }), part("btn", "button", 20, 0, { closed: true })],
  wires: [
    { id: "w1", a: { part: "bat", pin: 0 }, b: { part: "res", pin: 0 }, broken: true },
    { id: "w2", a: { part: "res", pin: 1 }, b: { part: "btn", pin: 0 } },
  ],
});
const ids = () => { let n = 0; return () => `new${n++}`; };

it("selects the parts a box touches and only the wires between them", () => {
  expect([...inBox(circuit(), { x: -5, y: -5 }, { x: 9, y: 5 })]).toEqual(["bat", "res", "w1"]);
  // Dragging up and to the left works the same way.
  expect([...inBox(circuit(), { x: 9, y: 5 }, { x: -5, y: -5 })]).toEqual(["bat", "res", "w1"]);
  // A box over just the middle of a wire holds nothing.
  expect(inBox(circuit(), { x: 4, y: -1 }, { x: 6, y: 1 }).size).toBe(0);
});

it("follows a part's turned shape", () => {
  const c: Circuit = { parts: [part("r", "resistor", 0, 0, { rot: 1 })], wires: [] };
  expect(inBox(c, { x: 1.8, y: -0.2 }, { x: 3, y: 0.2 }).size).toBe(0);
  expect(inBox(c, { x: -0.2, y: 1.8 }, { x: 0.2, y: 3 }).size).toBe(1);
});

it("copies parts fresh and leaves the originals alone", () => {
  const c = circuit();
  const copy = copyGroup(c, new Set(["bat", "res", "btn"]));
  expect(copy.wires.map((w) => w.id)).toEqual(["w1", "w2"]);
  expect([...copy.parts, ...copy.wires].some((x) => x.broken)).toBe(false);
  expect(copy.parts[2].closed).toBe(false);
  expect(c).toEqual(circuit());
});

it("pastes with new ids, the same layout and wires joined to the new parts", () => {
  const c = circuit();
  const made = placeGroup(c, copyGroup(c, new Set(["bat", "res"])), { x: 5, y: 30 }, ids());
  expect(made.parts.map((p) => [p.id, p.x, p.y])).toEqual([["new0", 0, 30], ["new1", 10, 30]]);
  expect(made.wires).toEqual([{ id: "new2", a: { part: "new0", pin: 0 }, b: { part: "new1", pin: 0 } }]);
});

it("moves a pasted group down past parts in the way, all together", () => {
  const c = circuit();
  const made = placeGroup(c, copyGroup(c, new Set(["bat", "res"])), { x: 5, y: 0 }, ids());
  expect(made.parts[0].y).toBeGreaterThan(1);
  expect(made.parts[1].y).toBe(made.parts[0].y);
});
