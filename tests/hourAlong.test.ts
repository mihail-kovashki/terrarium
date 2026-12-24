import { expect, it } from "vitest";
import { hourAlong, hourBrought } from "../src/app/hourControl";

it("takes the chosen hour along to a tree and back", () => {
  const there = `#${new URLSearchParams({ tree: "12", ...hourAlong(20.5) })}`;
  expect(there).toBe("#tree=12&hour=20.5");
  expect(hourBrought(there)).toBe(20.5);
  expect(hourBrought(`#${new URLSearchParams({ shelf: "", ...hourAlong(0) })}`)).toBe(0);
});

it("follows the clock when no hour was chosen, or when the address says something else", () => {
  for (const hash of ["", "#shelf", "#shelf=", `#${new URLSearchParams(hourAlong(undefined))}`, "#hour=", "#hour=late", "#hour=-1", "#hour=30"]) expect(hourBrought(hash), hash).toBeUndefined();
});
