import { expect, it } from "vitest";
import { routeAll, wireColors } from "../src/draw";
import { example, EXAMPLES } from "../src/examples";

it("never draws separate wires on top of each other", () => {
  for (const id of Object.keys(EXAMPLES)) {
    const c = example(id);
    const colors = wireColors(c);
    const segments = [...routeAll(c)].flatMap(([id, path]) => path.slice(1).map((q, i) => ({ id, p: path[i], q })));
    for (const a of segments) for (const b of segments) {
      if (a.id >= b.id || colors.get(a.id) === colors.get(b.id)) continue;
      const w = Math.min(Math.max(a.p.x, a.q.x), Math.max(b.p.x, b.q.x)) - Math.max(Math.min(a.p.x, a.q.x), Math.min(b.p.x, b.q.x));
      const h = Math.min(Math.max(a.p.y, a.q.y), Math.max(b.p.y, b.q.y)) - Math.max(Math.min(a.p.y, a.q.y), Math.min(b.p.y, b.q.y));
      expect(w >= 0 && h >= 0 && w + h > 0, `${a.id} covers ${b.id}`).toBe(false);
    }
  }
});

it("colours wires by what they are joined to", () => {
  expect([...wireColors(example("ex4-run-a-servo")).values()]).toEqual(["plus", "minus", "minus", "signal"]);
});
