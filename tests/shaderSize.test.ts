import { expect, it } from "vitest";
import { GROUND_COLOR, GROUND_FUNCTIONS } from "../src/render/groundShader";
import { colorOfLayers, POURED_FUNCTIONS } from "../src/render/pouredShader";

/**
 * About how long a shader is once every function is pasted in where it is
 * used, and every loop with a fixed count is unrolled. That is what Windows
 * makes of it before the first picture, on the processor, so a strong graphics
 * card doesn't help. When it came to 16,500 here, a first visit took half a minute. With 4,200 it takes under 4 seconds.
 */
function pastedIn(functions: string, main: string): number {
  const plain = (text: string) => text.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, "");
  const bodies = new Map<string, string>();
  const sizes = new Map<string, number>();
  const past = (text: string, from: number, open: string, close: string): number => {
    let deep = 0;
    for (let at = from; at < text.length; at++) {
      if (text[at] === open) deep++;
      else if (text[at] === close && --deep === 0) return at + 1;
    }
    throw new Error(`Never closed: ${text.slice(from, from + 80)}`);
  };
  const size = (text: string): number => {
    const loop = /\bfor \(/.exec(text);
    if (loop) {
      const head = past(text, loop.index + 4, "(", ")");
      const inside = text.slice(head).trimStart();
      const start = text.length - inside.length;
      // What it repeats is a block, one statement, or another loop.
      const next = /^for \(/.test(inside) ? past(text, start + 4, "(", ")") : start;
      const block = text.indexOf("{", next);
      const line = text.indexOf(";", next);
      const end = block >= 0 && block < line ? past(text, block, "{", "}") : line + 1;
      const count = /int \w+ = (-?\d+); \w+ (<=?) (\d+);/.exec(text.slice(loop.index, head));
      const times = count ? Number(count[3]) - Number(count[1]) + (count[2] === "<=" ? 1 : 0) : 1;
      return size(text.slice(0, loop.index)) + times * size(text.slice(start, end)) + size(text.slice(end));
    }
    let sum = 0;
    for (const [word] of text.matchAll(/[A-Za-z_]\w*(?= ?\()|[-+*/<>?]/g)) sum += bodies.has(word) ? sizeOf(word) : 1;
    return sum;
  };
  const sizeOf = (name: string): number => {
    if (!sizes.has(name)) sizes.set(name, size(bodies.get(name)!));
    return sizes.get(name)!;
  };
  const all = plain(functions);
  for (const found of all.matchAll(/^ *\w+ (\w+)\([^)]*\) \{/gm)) {
    const block = found.index + found[0].length - 1;
    bodies.set(found[1]!, all.slice(block, past(all, block, "{", "}")));
  }
  return size(plain(main));
}

it("keeps the ground's shader short enough for Windows", () => {
  // Before raising this, time a first visit on Windows, in a browser profile that is new.
  expect(pastedIn(GROUND_FUNCTIONS + POURED_FUNCTIONS, colorOfLayers(GROUND_COLOR))).toBeLessThan(5_000);
});

it("counts what is pasted in and unrolled", () => {
  const functions = "float one(float a) { return a + a; }\nfloat two(float a) { return one(a) * one(a); }\n";
  expect(pastedIn(functions, "x = two(1.0);")).toBe(3);
  expect(pastedIn(functions, "for (int i = 0; i < 4; i++) { x = two(1.0); }")).toBe(12);
  expect(pastedIn(functions, "for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) { x = one(1.0); } y = one(2.0);")).toBe(10);
  expect(pastedIn(functions, "for (int i = 0; i < many; i++) { x = two(1.0); }")).toBe(3);
});
