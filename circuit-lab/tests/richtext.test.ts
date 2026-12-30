import { describe, expect, it } from "vitest";
import { nextBullet, parse, parseInline, restyle, type Edit, type Style } from "../src/richtext";

const b = (...children: any[]) => ({ tag: "b", children });
const i = (...children: any[]) => ({ tag: "i", children });
const applied = (text: string, e: Edit) => text.slice(0, e.from) + e.text + text.slice(e.to);
/** Styles the part of the text between [ and ]. */
function press(marked: string, ...styles: Style[]): string {
  let start = marked.indexOf("["), end = marked.indexOf("]") - 1, text = marked.replace(/[[\]]/g, "");
  for (const s of styles) {
    const e = restyle(text, start, end, s);
    text = applied(text, e);
    [start, end] = [e.start, e.end];
  }
  return text;
}

describe("showing formatted text", () => {
  it("reads bold, italic and both together", () => {
    expect(parseInline("a **b** *c* ***d***")).toEqual(["a ", b("b"), " ", i("c"), " ", b(i("d"))]);
    expect(parseInline("*a **b** c*")).toEqual([i("a ", b("b"), " c")]);
  });
  it("leaves multiplication alone", () => {
    for (const s of ["P = V*I*2", "2 * 3 * 4", "a ** b ** c"]) expect(parseInline(s)).toEqual([s]);
  });
  it("groups bullets and keeps spaces and line breaks in the rest", () => {
    expect(parse("Parts:\n\n- fuse\n- **motor**\n\n   6V ── fuse\nend")).toEqual([
      { tag: "p", children: ["Parts:"] },
      { tag: "ul", items: [["fuse"], [b("motor")]] },
      { tag: "p", children: ["   6V ── fuse", "\n", "end"] },
    ]);
  });
});

describe("formatting buttons", () => {
  it("adds a style and takes it away again", () => {
    expect(press("a [big] dog", "bold")).toBe("a **big** dog");
    for (const s of ["bold", "italic", "bullets"] as const) expect(press("a [big] dog", s, s)).toBe("a big dog");
    expect(press("a [big] dog", "bold", "italic")).toBe("a ***big*** dog");
    expect(press("a [big] dog", "bold", "italic", "bold")).toBe("a *big* dog");
    expect(press("a [big] dog", "bold", "italic", "italic")).toBe("a **big** dog");
    expect(press("a **[big]** dog", "bold")).toBe("a big dog");
  });
  it("takes in the whole word and skips spaces at the edges", () => {
    expect(press("a b[i]g dog", "italic")).toBe("a *big* dog");
    expect(press("a bi[]g dog", "bold")).toBe("a **big** dog");
    expect(press("a[ big ]dog", "bold")).toBe("a **big** dog");
  });
  it("starts and cancels a style when nothing is selected", () => {
    expect(press("[]", "bold")).toBe("****");
    expect(press("[]", "bold", "bold")).toBe("");
    expect(press("[]", "italic", "italic")).toBe("");
  });
  it("styles each line separately and merges what was already styled", () => {
    expect(press("[- one\n\ntwo]", "bold")).toBe("- **one**\n\n**two**");
    expect(press("[**a** and b]", "bold")).toBe("**a and b**");
    expect(press("[**a** and **b**]", "bold")).toBe("**a and b**");
  });
  it("turns lines into bullets", () => {
    expect(press("top\n[one\ntwo]\nend", "bullets")).toBe("top\n- one\n- two\nend");
    expect(press("[one\n]two", "bullets")).toBe("- one\ntwo");
    expect(press("[]", "bullets")).toBe("- ");
    expect(press("[- one\ntwo]", "bullets")).toBe("- one\n- two");
  });
  it("continues a list on Enter and ends it on an empty bullet", () => {
    expect(applied("- one", nextBullet("- one", 5)!)).toBe("- one\n- ");
    expect(applied("- one\n- ", nextBullet("- one\n- ", 8)!)).toBe("- one\n");
    expect(nextBullet("one", 3)).toBeNull();
  });
});
