import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { store } from "../server/results";
import { byTopic, clock, problems, score, shuffled, stageTitle, type Exam } from "../src/exam";

const TESTS = join(__dirname, "../tests");
/** Every test file and the stage folder it is in. */
const PATHS = readdirSync(TESTS).flatMap((stage) => readdirSync(join(TESTS, stage)).map((file) => ({ stage, file })));
const load = (file: string): Exam => ({ id: file.replace(".json", ""), ...JSON.parse(readFileSync(join(TESTS, PATHS.find((p) => p.file === file)!.stage, file), "utf8")) });

describe("test files", () => {
  it.each(PATHS)("$stage/$file has no mistakes", ({ stage, file }) => {
    expect(stage).toMatch(/^stage-\d+-[a-z0-9-]+$/);
    expect(file).toMatch(/^[a-z0-9-]+\.json$/);
    expect(problems(load(file))).toEqual([]);
  });

  it("never uses a file name twice, because results are matched by it", () => {
    const names = PATHS.map((p) => p.file);
    expect(new Set(names).size).toBe(names.length);
  });

  it("names a stage after its folder", () => expect(stageTitle("stage-2-motors-and-gears")).toBe("Stage 2: Motors and gears"));

  it("finds an answer that points at no option", () => {
    const exam = load("01-electricity.json");
    exam.questions[0].answer = 9;
    expect(problems(exam)).toHaveLength(1);
  });
});

describe("electricity answers, worked out again from the formulas", () => {
  const exam = load("01-electricity.json");
  const right = (id: string) => { const q = exam.questions.find((x) => x.id === id)!; return q.options[q.answer]; };
  const say = (n: number) => String(Number(n.toPrecision(3)));

  it.each<[string, string[]]>([
    ["led-current", [`${say(((12 - 3) / 450) * 1000)} mA`]],
    ["easy-path", [`${say(6 / 60)} A goes through the 60`, `${say(6 / 20)} A through the 20`]],
    ["double-current", [`from ${say(0.5 ** 2 * 0.4)} W`, `to ${say(1 ** 2 * 0.4)} W`]],
    ["pick-resistor", [`${say((6 - 2) / 0.008)} Ω`]],
    ["joined-current", [`${7 + 4} mA`]],
    ["fuse-count", [`${say(3 * (8 / 40))} A becomes ${say(6 * (8 / 40))} A`]],
    ["bad-connector", [`${say((10 / (10 + 40)) * 40)} V`]],
    ["resistor-burns", [`${say(9 ** 2 / 150)} W`]],
    ["stacked-sources", [`${say(6 + 3.3)} V`]],
  ])("%s", (id, parts) => { for (const part of parts) expect(right(id)).toContain(part); });

  it("unknown-led: only one resistor passes the worst case", () => {
    const q = exam.questions.find((x) => x.id === "unknown-led")!;
    expect(q.options.filter((o) => 8 / parseFloat(o) <= 0.02)).toEqual([q.options[q.answer]]);
  });
});

/** One file per topic: half theory, half calculations. Every calculation is worked out again here. */
describe("topic tests", () => {
  const files = PATHS.map((p) => p.file).filter((f) => f.startsWith("topic-"));
  const say = (n: number) => String(Number(n.toPrecision(3)));
  const mA = (amps: number) => `${say(amps * 1000)} mA`;

  it.each(files)("%s has 10 theory and 10 calculation questions in 15 minutes", (file) => {
    const exam = load(file);
    expect(exam.minutes).toBe(15);
    for (const topic of ["Theory", "Calculations"]) expect(exam.questions.filter((q) => q.topic === topic)).toHaveLength(10);
  });

  const answers: Record<string, Record<string, string>> = {
    "topic-01-volts-amps-ohms.json": {
      "find-amps": mA(24 / 480),
      "find-volts": `${say(0.15 * 40)} V`,
      "find-ohms": `${say(12 / 0.8)} Ω`,
      "kilo-ohms": mA(3.3 / 2200),
      "lowest-ohms": `${say(5 / 0.25)} Ω`,
      "label-trap": `${say(5 / 25)} A`,
      "fewer-volts": `${say(3 / (9 / 0.6))} A`,
      "most-current": [[50, 10], [80, 12], [20, 6], [12, 3]].sort((a, b) => b[1] / b[0] - a[1] / a[0]).map(([r, v]) => `${r} Ω on ${v} V`)[0],
      "next-reading": `${say(7 / (4 / 0.1))} A`,
      "too-hungry": `It tries to take ${say(6 / 3)} A, which overloads the supply`,
    },
    "topic-06-meters-short-circuits.json": {
      "loop-reading": mA(15 / 600),
      "across-second": `${say((12 / (100 + 200)) * 200)} V`,
      "before-split": `${say(6 / 30 + 6 / 20)} A`,
      "stray-bypass": `It goes from ${mA(5 / (100 + 150))} to ${mA(5 / 100)}`,
      "battery-inside": `${say(1.5 / 0.3)} A`,
      "ammeter-on-supply": `${say(5 / 0.1)} A, so the fuse blows`,
      "voltmeter-current": `${(5 / 10_000_000).toFixed(7)} A`,
      "open-switch": `${say(0 * 150)} V and ${say(9 - 0 * 150)} V`,
      "volts-to-amps": mA(2 / 50),
      "motor-ohms": `${say(4.5 / 0.3)} Ω`,
    },
    "topic-07-supplies-shared-ground.json": {
      "six-cells": `${say(6 * 1.5)} V`,
      "one-backwards": `${say(3 * 1.5 - 1.5)} V`,
      "stacked-wrong": `${say(7.4 + 5)} V`,
      "grounds-right": `${say(0 + 3.3)} V`,
      "between-plus": `${say(12 - 5)} V`,
      "two-cells-load": mA((2 * 1.5) / 40),
      "smallest-supply": `5 V, ${[1, 1.5, 2].find((a) => a >= 4 * 0.35 + 0.2)} A`,
      "how-many-servos": say(Math.floor(0.5 / 0.2)),
      "cells-needed": say(12 / 1.5),
      "spare-amps": `${say(6 * 0.45)} A, with ${say(4 - 6 * 0.45)} A spare`,
    },
  };

  it.each(files)("%s: every calculation gives the marked answer", (file) => {
    const marked = load(file).questions.filter((q) => q.topic === "Calculations").map((q) => [q.id, q.options[q.answer]]);
    expect(Object.fromEntries(marked)).toEqual(answers[file]);
  });
});

describe("marking", () => {
  const q = { question: "?", options: ["a", "b"], answer: 1, why: "w", remember: "r" };
  const exam: Exam = { id: "x", title: "X", description: "d", minutes: 1, questions: [{ ...q, id: "1", topic: "A" }, { ...q, id: "2", topic: "B" }, { ...q, id: "3", topic: "B" }] };

  it("counts blanks as wrong and puts the weakest topic first", () => {
    expect(score(exam, { 1: 1, 2: 0 })).toBe(1);
    expect(byTopic(exam, { 1: 1, 2: 0 })).toEqual([{ topic: "B", right: 0, total: 2 }, { topic: "A", right: 1, total: 1 }]);
  });
  it("shuffles without losing options", () => expect(shuffled(5).sort()).toEqual([0, 1, 2, 3, 4]));
  it("shows the time left", () => expect([900_000, 61_000, 9_001, -5].map(clock)).toEqual(["15:00", "1:01", "0:10", "0:00"]));
});

describe("saving results", () => {
  let folder: string;
  beforeEach(() => { folder = mkdtempSync(join(tmpdir(), "results-")); });
  afterEach(() => rmSync(folder, { recursive: true }));
  const result = { examId: "01-electricity", finishedAt: "2026-12-29T10:00:00.000Z", seconds: 600, score: 1, total: 2, answers: { a: 1 } };

  it("saves results and lists the newest first, skipping broken files", () => {
    const files = store(folder);
    files.add(result);
    files.add({ ...result, finishedAt: "2026-12-30T10:00:00.000Z" });
    writeFileSync(join(folder, "broken.json"), "{");
    expect(files.list().map((r) => r.finishedAt.slice(0, 10))).toEqual(["2026-12-30", "2026-12-29"]);
  });
  it("refuses a result that could write outside the folder", () => {
    expect(() => store(folder).add({ ...result, examId: "../secret" })).toThrow("not a test result");
  });
});
