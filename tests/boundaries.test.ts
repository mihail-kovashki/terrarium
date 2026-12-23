import { expect, it } from "vitest";

const files = import.meta.glob("../src/sim/**/*.ts", {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

// The DOM is kept out by tsconfig.sim.json, which leaves its types out.
it("keeps the simulation free of rendering, chance and clocks", () => {
  expect(Object.keys(files).length).toBeGreaterThan(0);
  for (const [name, source] of Object.entries(files)) {
    for (const [, from] of source.matchAll(/from\s+["']([^"']+)["']/g)) {
      expect(from, `${name} may only import from the simulation`).toMatch(
        /^\.\/|^\.\.\/(?!render|app)/,
      );
    }
    expect(source, name).not.toMatch(/Math\.random|Date\.now|new Date\b|performance\./);
  }
});
