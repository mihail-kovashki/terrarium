import { growthAt, looksAge } from "../sim/growth";
import { isPlant, mostTilt, SCALE, type Item } from "../sim/items";
import type { ArrangeTool } from "./arrangeTool";

const DEGREES = 180 / Math.PI;
/** One unit in the jar is ten centimetres. */
const CM = 10;

interface Field {
  label: string;
  unit: string;
  step: number;
  places: number;
  read(item: Item): number;
  write(item: Item, value: number): void;
  /** Whether it means anything for this thing. */
  for?(item: Item): boolean;
}

/** Numbers for the one thing that is chosen, for whoever wants to be exact. */
export function createExactPanel(tool: ArrangeTool) {
  const { edit } = tool;
  const panel = document.querySelector<HTMLElement>("#exact")!;
  const list = document.querySelector<HTMLElement>("#exact-fields")!;
  let wanted = false;

  const tilt = (item: Item, axis: 0 | 1, value: number) => {
    const now = edit.tiltOf(item);
    const most = mostTilt(item.kind);
    const angle = Math.min(Math.max(value / DEGREES, -most), most);
    edit.set({ tilt: axis === 0 ? [angle, now[1]] : [now[0], angle] });
  };
  const fields: Field[] = [
    { label: "Across", unit: "cm", step: 0.1, places: 1, read: ({ x }) => x * CM, write: (_, value) => edit.set({ x: value / CM }) },
    { label: "Forward", unit: "cm", step: 0.1, places: 1, read: ({ z }) => z * CM, write: (_, value) => edit.set({ z: value / CM }) },
    { label: "Lifted", unit: "cm", step: 0.1, places: 1, read: ({ lift }) => lift * CM, write: (_, value) => edit.set({ lift: value / CM }) },
    {
      label: "Turn",
      unit: "°",
      step: 1,
      places: 0,
      read: ({ turn }) => Math.atan2(Math.sin(turn), Math.cos(turn)) * DEGREES,
      write: (_, value) => edit.set({ turn: value / DEGREES }),
    },
    { label: "Tilt sideways", unit: "°", step: 1, places: 0, read: (item) => edit.tiltOf(item)[0] * DEGREES, write: (item, value) => tilt(item, 0, value) },
    { label: "Tilt forward", unit: "°", step: 1, places: 0, read: (item) => edit.tiltOf(item)[1] * DEGREES, write: (item, value) => tilt(item, 1, value) },
    {
      label: "Size",
      unit: "%",
      step: 1,
      places: 0,
      read: ({ scale }) => scale * 100,
      write: (_, value) => edit.set({ scale: Math.min(Math.max(value / 100, SCALE.smallest), SCALE.largest) }),
    },
    {
      label: "Grown",
      unit: "%",
      step: 1,
      places: 0,
      for: ({ kind }) => isPlant(kind),
      read: (item) => growthAt(looksAge(item)) * 100,
      write: (item, value) => edit.trim(value / 100 >= growthAt(item.age) ? -1 : growthAt(looksAge(item)) - value / 100),
    },
  ];

  const inputs = fields.map((field) => {
    const row = document.createElement("label");
    const input = document.createElement("input");
    const unit = document.createElement("span");
    input.type = "number";
    input.step = String(field.step);
    unit.textContent = field.unit;
    row.append(field.label, input, unit);
    list.append(row);
    input.addEventListener("input", () => {
      const [item] = tool.chosen;
      const value = input.valueAsNumber;
      if (!item || Number.isNaN(value)) return;
      if (!edit.busy) edit.begin();
      field.write(item, value);
    });
    // Afterwards it shows what came of it, which can be less than was asked for.
    input.addEventListener("change", () => {
      edit.finish();
      refresh(true);
    });
    return { field, row, input };
  });
  document.querySelector("#rest")!.addEventListener("click", () => {
    edit.begin();
    edit.rest();
    edit.finish();
    refresh(true);
  });

  const refresh = (all = false) => {
    const [item, another] = tool.chosen;
    panel.hidden = !wanted || !item || !!another;
    if (panel.hidden || !item) return;
    for (const { field, row, input } of inputs) {
      row.hidden = !(field.for?.(item) ?? true);
      if (!all && document.activeElement === input) continue;
      // A minus sign in front of nothing looks like a mistake.
      input.value = String(Number(field.read(item).toFixed(field.places)) + 0);
    }
  };

  return {
    refresh,
    toggle() {
      wanted = !wanted;
      refresh(true);
    },
  };
}
