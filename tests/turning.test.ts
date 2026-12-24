import { describe, expect, it } from "vitest";

/** As text, which spoils the numbers of the shape. What the file says about its parts comes first, and is plain JSON. */
const mills = import.meta.glob<string>("../public/models/ornament-windmill-*.glb", { query: "?raw", import: "default", eager: true });

describe("a windmill", () => {
  it("brings its sails as a part of their own", () => {
    expect(Object.keys(mills)).toHaveLength(2);
    for (const file of Object.values(mills)) {
      const part = /\{[^{}]*"name":"turning"[^{}]*"translation"[^{}]*\}|\{[^{}]*"translation"[^{}]*"name":"turning"[^{}]*\}/.exec(file)?.[0];
      const { translation } = JSON.parse(part ?? "{}") as { translation?: number[] };
      // The game turns them around this point, which is the hub in front of the house.
      expect(translation?.[1]).toBeGreaterThan(0.35);
      expect(translation?.[2]).toBeGreaterThan(0.1);
    }
  });
});
