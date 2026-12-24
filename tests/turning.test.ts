import { describe, expect, it } from "vitest";

const mills = import.meta.glob<string>("../public/models/ornament-windmill-*.glb", { query: "?inline", import: "default", eager: true });

/** The nodes of a model, as its file lists them. */
function nodesOf(inline: string): { name: string; translation?: number[] }[] {
  const bytes = Uint8Array.from(atob(inline.slice(inline.indexOf(",") + 1)), (letter) => letter.charCodeAt(0));
  const length = new DataView(bytes.buffer).getUint32(12, true);
  return JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + length))).nodes;
}

describe("a windmill", () => {
  it("brings its sails as a part of their own", () => {
    expect(Object.keys(mills)).toHaveLength(2);
    for (const file of Object.values(mills)) {
      const sails = nodesOf(file).find(({ name }) => name === "turning");
      // The game turns them around this point, which is the hub in front of the house.
      expect(sails?.translation?.[1]).toBeGreaterThan(0.35);
      expect(sails?.translation?.[2]).toBeGreaterThan(0.1);
    }
  });
});
