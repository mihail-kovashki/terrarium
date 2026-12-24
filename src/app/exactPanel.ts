import { growthAt, looksAge } from "../sim/growth";
import { isPlant, mostTilt, SCALE, type Item, type Placement } from "../sim/items";
import type { ArrangeTool } from "./arrangeTool";
import { shapesLike } from "./models";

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

interface Layout {
  label: string;
  hint: string;
  places(items: readonly Item[]): Partial<Placement>[];
}

const average = (values: readonly number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
const middleOf = (items: readonly Item[]) => ({ x: average(items.map(({ x }) => x)), z: average(items.map(({ z }) => z)) });

/** Ways to lay out several things at once. */
const LAYOUTS: readonly Layout[] = [
  {
    label: "In a line",
    hint: "Evenly spaced between the two that are furthest apart",
    places(items) {
      let ends = [items[0]!, items[1]!] as const;
      for (const a of items) {
        for (const b of items) {
          if (Math.hypot(a.x - b.x, a.z - b.z) > Math.hypot(ends[0].x - ends[1].x, ends[0].z - ends[1].z)) ends = [a, b];
        }
      }
      const [from, to] = ends;
      const along = ({ x, z }: Item) => (x - from.x) * (to.x - from.x) + (z - from.z) * (to.z - from.z);
      const order = [...items].sort((a, b) => along(a) - along(b));
      return items.map((item) => {
        const part = order.indexOf(item) / (items.length - 1);
        return { x: from.x + (to.x - from.x) * part, z: from.z + (to.z - from.z) * part };
      });
    },
  },
  {
    label: "Same across",
    hint: "One behind the other, as far across as the first you chose",
    places: (items) => items.map(() => ({ x: items[0]!.x })),
  },
  {
    label: "Same forward",
    hint: "Side by side, as far forward as the first you chose",
    places: (items) => items.map(() => ({ z: items[0]!.z })),
  },
  {
    label: "In a ring",
    hint: "Evenly spaced around their middle, as far out as they are on average",
    places(items) {
      const { x, z } = middleOf(items);
      const angle = (item: Item) => Math.atan2(item.x - x, item.z - z);
      const reach = Math.max(average(items.map((item) => Math.hypot(item.x - x, item.z - z))), 0.12);
      const order = [...items].sort((a, b) => angle(a) - angle(b));
      const start = angle(order[0]!);
      return items.map((item) => {
        const at = start + (order.indexOf(item) / items.length) * Math.PI * 2;
        return { x: x + Math.sin(at) * reach, z: z + Math.cos(at) * reach };
      });
    },
  },
  {
    label: "Further apart",
    hint: "A little more room between them",
    places(items) {
      const { x, z } = middleOf(items);
      return items.map((item) => ({ x: x + (item.x - x) * 1.15, z: z + (item.z - z) * 1.15 }));
    },
  },
  {
    label: "Closer together",
    hint: "A little less room between them",
    places(items) {
      const { x, z } = middleOf(items);
      return items.map((item) => ({ x: x + (item.x - x) / 1.15, z: z + (item.z - z) / 1.15 }));
    },
  },
  {
    label: "Face outwards",
    hint: "Turn each one's front away from their middle",
    places(items) {
      const { x, z } = middleOf(items);
      return items.map((item) => ({ turn: Math.atan2(item.x - x, item.z - z) }));
    },
  },
  {
    label: "Vary them",
    hint: "Turn, resize and shift each one a little, as nature would",
    places: (items) =>
      items.map((item) => {
        const some = (most: number) => (Math.random() * 2 - 1) * most;
        return {
          turn: Math.random() * Math.PI * 2,
          scale: Math.min(Math.max(item.scale * (1 + some(0.2)), SCALE.smallest), SCALE.largest),
          x: item.x + some(0.04),
          z: item.z + some(0.04),
        };
      }),
  },
];

/** Numbers for the one thing that is chosen, for whoever wants to be exact. */
export function createExactPanel(tool: ArrangeTool, sizeOf: (item: Item) => string) {
  const { edit } = tool;
  const panel = document.querySelector<HTMLElement>("#exact")!;
  const list = document.querySelector<HTMLElement>("#exact-fields")!;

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

  const size = document.querySelector<HTMLElement>("#exact-size")!;
  const hint = document.querySelector<HTMLElement>("#exact-hint")!;
  const several = document.querySelector<HTMLElement>("#exact-several")!;
  const rest = document.querySelector<HTMLElement>("#rest")!;
  for (const { label, hint, places } of LAYOUTS) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.title = hint;
    button.addEventListener("click", () => void edit.arrange(label, places));
    several.append(button);
  }

  // The shapes of a stone, a piece of wood or an ornament. New things come as any of them, unless one is asked for here.
  const shapes = document.querySelector<HTMLElement>("#exact-shapes")!;
  let shapeButtons: { model: string | undefined; button: HTMLButtonElement }[] = [];
  let shapesFor = "";
  const pickShape = (model: string | undefined) => {
    const [item] = tool.chosen;
    if (!item) tool.shapeInHand = model;
    else if (model && model !== item.model) void edit.shape(model);
  };
  const refreshShapes = (item: Item | undefined) => {
    const held = item ? undefined : tool.carrying;
    const all = shapesLike(item?.model ?? held?.models[0]);
    const now = all.length > 1 ? `${all[0]!.model} ${!!held}` : "";
    if (now !== shapesFor) {
      shapesFor = now;
      const offered = held ? [{ model: undefined, label: "Any" }, ...all] : all;
      shapeButtons = offered.map(({ model, label }) => {
        const button = document.createElement("button");
        button.type = "button";
        button.append(label);
        if (model) {
          // Made only now, so nothing is fetched for whoever never opens this.
          const picture = document.createElement("img");
          picture.src = `thumbs/${model}.webp`;
          picture.alt = "";
          picture.draggable = false;
          picture.addEventListener("error", () => picture.remove());
          button.prepend(picture);
        }
        button.title = model ? `The shape called ${label}` : "A different one each time";
        button.addEventListener("click", () => pickShape(model));
        return { model, button };
      });
      shapes.replaceChildren(...shapeButtons.map(({ button }) => button));
    }
    shapes.hidden = now === "";
    const chosen = item ? item.model : tool.shapeInHand;
    for (const { model, button } of shapeButtons) button.setAttribute("aria-pressed", String(model === chosen));
  };

  const refresh = (all = false) => {
    const [item, another] = tool.chosen;
    if (panel.hidden) return;
    refreshShapes(another ? undefined : item);
    size.hidden = !item || !!another;
    hint.hidden = !!item || !shapes.hidden;
    list.hidden = rest.hidden = !item || !!another;
    several.hidden = !another;
    if (!item || another) return;
    size.textContent = sizeOf(item);
    for (const { field, row, input } of inputs) {
      row.hidden = !(field.for?.(item) ?? true);
      if (!all && document.activeElement === input) continue;
      // A minus sign in front of nothing looks like a mistake.
      input.value = String(Number(field.read(item).toFixed(field.places)) + 0);
    }
  };

  return { refresh };
}
