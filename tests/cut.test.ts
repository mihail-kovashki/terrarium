import { describe, expect, it } from "vitest";
import { MATURE_MS } from "../src/sim/growth";
import { nextItem, placeItem } from "../src/sim/items";
import { deserialize, serialize } from "../src/sim/save";
import { itemShape } from "../src/sim/shapes";
import { boundsOf, CUT_FORMS, cutPlant } from "../src/sim/shapes/cut";
import { SPECIES } from "../src/sim/species";
import { createJar } from "../src/sim/state";

describe.each([...SPECIES.keys()])("cutting a %s", (kind) => {
  const whole = itemShape(kind, 5, MATURE_MS);
  const grown = boundsOf(whole);

  it.each(CUT_FORMS)("to a %s keeps it inside, and all its points", (form) => {
    const cut = cutPlant(whole, { form, size: 0.6 }, grown);
    expect(cut.positions).toHaveLength(whole.positions.length);
    expect(cut.positions.every(Number.isFinite)).toBe(true);
    // A leaf at the edge may reach out by a little.
    const slack = grown.low > 0 ? 0.12 : 1e-3;
    const { high, wide } = boundsOf(cut);
    expect(high).toBeLessThanOrEqual(grown.low + (grown.high - grown.low) * 0.6 + 1e-3 + slack);
    expect(wide).toBeLessThanOrEqual(grown.wide * 0.62 + 0.01 + slack);
  });
});

it("saves the shape, and gives older jars none", () => {
  const state = createJar(1, 0);
  placeItem(state, { ...nextItem(state, "fern"), cut: { form: "dome", size: 0.55 } });
  const text = serialize(state);
  expect(deserialize(text, 0)).toEqual({ ok: true, state });
  const old = JSON.parse(text);
  delete old.items[0].cut;
  expect(deserialize(JSON.stringify({ ...old, version: 13 }), 0)).toEqual({ ok: true, state: { ...state, items: [{ ...state.items[0], cut: null }] } });
});
