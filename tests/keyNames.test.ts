import { expect, test } from "vitest";
import { keyNames } from "../src/app/keyNames";

test("keys have their own names away from the Mac", () => {
  const names = {
    "⌘Z  ⇧⌘Z": "Ctrl+Z  Ctrl+Shift+Z",
    "⌘D  ⌥ drag": "Ctrl+D  Alt drag",
    "N  ⇧N": "N  Shift+N",
    "Nudge. ⇧ further, ⌥ finer": "Nudge. Shift further, Alt finer",
    "Copy (⌘D, or drag it with Alt)": "Copy (Ctrl+D, or drag it with Alt)",
    "⌫": "Delete",
    "⇧": "Shift",
  };
  for (const [mac, other] of Object.entries(names)) {
    expect(keyNames(mac, false)).toBe(other);
    expect(keyNames(mac, true)).toBe(mac);
  }
});
