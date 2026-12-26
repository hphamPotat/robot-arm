import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";
import { fileId, store } from "../server/circuits.js";
import { EXAMPLES } from "../src/examples";

let folder;
beforeEach(() => { folder = mkdtempSync(join(tmpdir(), "circuits-")); });
afterEach(() => rmSync(folder, { recursive: true }));
const blank = (name) => ({ name, parts: [], wires: [] });

it("numbers the examples in order", () => {
  expect(Object.values(EXAMPLES).map((e) => e.name.split(" - ")[0])).toEqual(["Ex1", "Ex2", "Ex3", "Ex4", "Ex5"]);
});
it("creates a file, then saves changes to it", () => {
  const files = store(folder);
  const { id } = files.create(blank("My first LED!"));
  expect(id).toBe("my-first-led");
  files.update(id, { ...blank("My first LED!"), parts: [{ id: "a" }] });
  expect(JSON.parse(readFileSync(join(folder, "my-first-led.json"), "utf8")).parts).toHaveLength(1);
  expect(files.list().map((c) => c.id)).toEqual(["my-first-led"]);
});
it("never replaces another circuit when creating one", () => {
  const files = store(folder);
  files.create(blank("Test 1"));
  expect(() => files.create(blank("test 1"))).toThrow("already have");
  expect(files.create(blank("Test-1")).id).toBe("test-1-2");
});
it("refuses to write outside the folder or to a missing file", () => {
  const files = store(folder);
  for (const id of ["../examples/ex1-light-an-led", "missing", ""]) expect(() => files.update(id, blank("x"))).toThrow("no longer exists");
  expect(readdirSync(folder)).toEqual([]);
});
it("refuses blank names and things that are not circuits", () => {
  const files = store(folder);
  expect(() => files.create(blank("  "))).toThrow("name");
  expect(() => files.create({ name: "x" })).toThrow("not a circuit");
});
it("skips damaged files when listing", () => {
  writeFileSync(join(folder, "bad.json"), "{");
  expect(store(folder).list()).toEqual([]);
});
it("makes safe file names", () => {
  expect(["Đèn điện é", "../../x", "CON", "!!!"].map(fileId)).toEqual(["en-ien-e", "x", "circuit-con", "circuit"]);
});
