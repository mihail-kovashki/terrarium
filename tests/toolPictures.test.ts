import { expect, it } from "vitest";
import { BRUSHES } from "../src/app/soilTool";
import { toolPicture } from "../src/app/toolPictures";

it("has a drawing for every brush with a button of its own, and for each drawer", () => {
  const brushes = BRUSHES.map(({ name, within }) => within ?? name);
  for (const name of [...brushes, "spoon", "stick", "mister", "rake", "plant", "ground", "water", "time"]) {
    expect(toolPicture(name), name).toContain("<svg");
  }
  expect(toolPicture("constructor")).toBe("");
});
