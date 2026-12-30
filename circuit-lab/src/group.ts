/** Works out what a selection box holds, and copies and pastes groups of parts with the wires between them. */
import { PARTS, type Circuit, type Part } from "./parts";

type Point = { x: number; y: number };

/** Half the width and height a part takes up on the mat, including its pins. */
function reach(p: Part): [number, number] {
  const { half, pins } = PARTS[p.type];
  const w = Math.max(half[0], ...pins.map((q) => Math.abs(q.x))), h = Math.max(half[1], ...pins.map((q) => Math.abs(q.y)));
  return p.rot % 2 ? [h, w] : [w, h];
}
/** The wires with both ends on the given parts. */
const wiresBetween = (c: Circuit, ids: Set<string>) => c.wires.filter((w) => ids.has(w.a.part) && ids.has(w.b.part));

/** Every part the box touches, plus the wires that join those parts to each other. `a` and `b` are opposite corners. */
export function inBox(c: Circuit, a: Point, b: Point): Set<string> {
  const ids = new Set(c.parts.filter((p) => {
    const [w, h] = reach(p);
    return p.x + w >= Math.min(a.x, b.x) && p.x - w <= Math.max(a.x, b.x) && p.y + h >= Math.min(a.y, b.y) && p.y - h <= Math.max(a.y, b.y);
  }).map((p) => p.id));
  for (const w of wiresBetween(c, ids)) ids.add(w.id);
  return ids;
}

/** Copies the chosen parts and the wires between them. Copies are fresh, even if the originals burned out or a button was held down. */
export function copyGroup(c: Circuit, ids: Set<string>): Circuit {
  const group: Circuit = structuredClone({ parts: c.parts.filter((p) => ids.has(p.id)), wires: wiresBetween(c, ids) });
  for (const x of [...group.parts, ...group.wires]) delete x.broken;
  for (const p of group.parts) if (p.type === "button") p.closed = false;
  return group;
}

/** A new copy of the group, centred on `at` and moved down past any part of the circuit in the way. */
export function placeGroup(c: Circuit, group: Circuit, at: Point, newId: () => string): Circuit {
  const middle = (n: number[]) => (Math.min(...n) + Math.max(...n)) / 2;
  const dx = Math.round(at.x - middle(group.parts.map((p) => p.x))), dy = Math.round(at.y - middle(group.parts.map((p) => p.y)));
  const ids = new Map(group.parts.map((p) => [p.id, newId()]));
  const parts = group.parts.map((p) => ({ ...p, id: ids.get(p.id)!, x: p.x + dx, y: p.y + dy }));
  const blocked = () => parts.some((a) => c.parts.some((b) => {
    const [aw, ah] = reach(a), [bw, bh] = reach(b);
    return Math.abs(a.x - b.x) <= aw + bw && Math.abs(a.y - b.y) <= ah + bh;
  }));
  while (blocked()) for (const p of parts) p.y++;
  const wires = group.wires.map((w) => ({ ...w, id: newId(), a: { ...w.a, part: ids.get(w.a.part)! }, b: { ...w.b, part: ids.get(w.b.part)! } }));
  return { parts, wires };
}
