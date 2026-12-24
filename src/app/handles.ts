import * as THREE from "three";
import type { ItemsView } from "../render/items";
import { growthAt, looksAge } from "../sim/growth";
import { isPlant, LIFT, mostTilt, SCALE, type Item } from "../sim/items";
import { CUT_FORMS, CUT_SIZE, type CutForm } from "../sim/shapes/cut";
import { createMoreButton } from "./moreButton";
import type { ArrangeTool } from "./arrangeTool";
import { slopOf } from "./pointer";

const TURN_PER_PIXEL = 0.013;
const TIP_PER_PIXEL = 0.011;
const GROW_PER_PIXEL = 0.006;
const TRIM_PER_PIXEL = 0.006;
const MOSS_PER_PIXEL = 0.006;
/** A window up to this high, in pixels, is a phone held sideways. */
const LOW = 480;
/** From the middle of a thing to the bar beside it, in pixels. */
const BESIDE = 40;
/** Nothing in the corners at the top is higher than this, in pixels, as long as it is closed. */
const CORNER = 90;
/** How grown a plant has to be before it can be cut. */
const TRIMMABLE = 0.03;

const FORM_NAMES: Record<CutForm | "free", string> = {
  free: "Let it grow as it likes",
  ball: "Cut to a ball",
  dome: "Cut to a dome",
  cone: "Cut to a cone",
  flat: "Cut flat",
};
const FORM_ICONS: Record<CutForm | "free", string> = {
  free: "M10 17V9M10 12c-4 0-5.500-2-5.500-5C8 7 10 8.500 10 12M10 9.500c0-3.500 2-5.500 5.500-5.500 0 3.500-2 5.500-5.500 5.500",
  ball: "M10 17v-4M14.500 8.500a4.500 4.500 0 1 1-9 0 4.500 4.500 0 0 1 9 0",
  dome: "M3.500 15.500a6.500 8.500 0 0 1 13 0z",
  cone: "M10 3.500l5.500 12h-11z",
  flat: "M4 7.500h12v8H4z",
};

interface Slider {
  name: string;
  /** Whether it means anything for this thing now. */
  for?(item: Item): boolean;
  range(item: Item): readonly [least: number, most: number];
  read(item: Item): number;
  /** Changes the chosen things as the slider goes from one value to another. */
  write(value: number, last: number, item: Item): void;
}

/** One thing about what is chosen that can be changed by dragging its button, or with the sliders it opens. */
interface Handle {
  button: HTMLButtonElement;
  /** How far the pointer went to the right and down, in pixels. */
  drag(right: number, down: number): unknown;
  sliders: readonly Slider[];
  /** Shapes to pick from, shown under the sliders. */
  forms?: boolean;
}

const button = (id: string) => document.querySelector<HTMLButtonElement>(`#${id}`)!;

/** The small bar above what is chosen. */
export function createHandles(tool: ArrangeTool, view: ItemsView, camera: THREE.Camera, snapTurn: () => number, snip?: () => void) {
  const bar = document.querySelector<HTMLElement>("#handles")!;
  const { edit } = tool;
  const trim = button("trim");
  const mossy = button("mossy");
  const group = button("group");

  /** Tips things as seen on the screen: to the right, and towards the player. */
  const tip = (right: number, near: number) => {
    const around = Math.atan2(camera.position.x, camera.position.z);
    const [cos, sin] = [Math.cos(around), Math.sin(around)];
    edit.tip(right * cos + near * sin, near * cos - right * sin);
  };
  const tiltSlider = (name: string, axis: 0 | 1): Slider => ({
    name,
    range: ({ kind }) => [-mostTilt(kind), mostTilt(kind)],
    read: (item) => edit.tiltOf(item)[axis],
    write: (value, last, item) => {
      if (tool.chosen.length > 1) return tip(axis === 0 ? value - last : 0, axis === 1 ? value - last : 0);
      const tilt = edit.tiltOf(item);
      edit.set({ tilt: axis === 0 ? [value, tilt[1]] : [tilt[0], value] });
    },
  });

  let turned = 0;
  const handles: Handle[] = [
    {
      button: button("turn"),
      drag(right) {
        const step = snapTurn();
        if (step === 0) return edit.turn(right * TURN_PER_PIXEL);
        // Turns in even steps, from wherever the first thing stood.
        turned += right * TURN_PER_PIXEL;
        const [item] = tool.chosen;
        if (!item || Math.abs(turned) < step / 2) return;
        const to = Math.round((item.turn + turned) / step) * step;
        edit.turn(to - item.turn);
        turned = 0;
      },
      sliders: [
        {
          name: "Turn",
          range: () => [-Math.PI, Math.PI],
          read: (item) => Math.atan2(Math.sin(item.turn), Math.cos(item.turn)),
          write: (value, last) => edit.turn(value - last),
        },
      ],
    },
    {
      button: button("tilt"),
      drag: (right, down) => tip(right * TIP_PER_PIXEL, down * TIP_PER_PIXEL),
      sliders: [
        tiltSlider("Tilt sideways", 0),
        tiltSlider("Tilt back and forth", 1),
        {
          name: "Bury or lift",
          range: () => [LIFT.lowest, LIFT.highest],
          read: (item) => item.lift,
          write: (value, last) => edit.lift(value - last),
        },
      ],
    },
    {
      button: button("size"),
      drag: (right) => edit.grow(Math.exp(right * GROW_PER_PIXEL)),
      sliders: [
        {
          name: "Size",
          range: () => [SCALE.smallest, SCALE.largest],
          read: (item) => item.scale,
          write: (value, last) => edit.grow(value / last),
        },
      ],
    },
    {
      button: mossy,
      drag: (right) => edit.moss(right * MOSS_PER_PIXEL),
      sliders: [
        {
          name: "How far moss has grown over it",
          range: () => [0, 1],
          read: ({ moss }) => moss,
          write: (value, last) => edit.moss(value - last),
        },
      ],
    },
    {
      // To the left cuts it back, and to the right lets it grow again.
      button: trim,
      drag: (right) => edit.trim(-right * TRIM_PER_PIXEL),
      sliders: [
        {
          name: "How much is left",
          range: (item) => [0, growthAt(item.age)],
          read: (item) => growthAt(looksAge(item)),
          write: (value, _, item) => {
            const back = value >= growthAt(item.age) - 0.005;
            edit.trim(back ? -1 : growthAt(looksAge(item)) - value);
          },
        },
        {
          name: "Size of the shape",
          for: ({ cut }) => cut !== null,
          range: () => [CUT_SIZE.smallest, CUT_SIZE.largest],
          read: ({ cut }) => cut?.size ?? CUT_SIZE.largest,
          write: (size, _, { cut }) => cut && edit.cut({ ...cut, size }),
        },
      ],
      forms: true,
    },
  ];

  // Sliders, for whoever would not think of dragging a button.
  const amounts = document.querySelector<HTMLElement>("#amounts")!;
  let open: { handle: Handle; inputs: { slider: Slider; row: HTMLElement; input: HTMLInputElement; last: number }[] } | undefined;
  let shownFor = "";
  let dragged = false;

  const forms = document.querySelector<HTMLElement>("#forms")!;
  const formButtons = ([null, ...CUT_FORMS] as const).map((form) => {
    const button = document.createElement("button");
    button.type = "button";
    button.title = FORM_NAMES[form ?? "free"];
    button.setAttribute("aria-label", button.title);
    button.innerHTML = `<svg viewBox="0 0 20 20"><path d="${FORM_ICONS[form ?? "free"]}" /></svg>`;
    button.addEventListener("click", () => {
      const [item] = tool.chosen;
      edit.begin();
      edit.cut(form && { form, size: item?.cut?.size ?? 0.75 });
      edit.finish();
    });
    forms.append(button);
    return { form, button };
  });

  if (snip) {
    const byHand = document.createElement("button");
    byHand.id = "snip-by-hand";
    byHand.type = "button";
    byHand.title = "Take the scissors and cut where you like (X)";
    byHand.textContent = "Snip by hand";
    byHand.addEventListener("click", snip);
    forms.append(byHand);
  }

  const show = (handle: Handle | undefined) => {
    edit.finish();
    open = handle && {
      handle,
      inputs: handle.sliders.map((slider) => {
        const input = document.createElement("input");
        input.type = "range";
        input.step = "any";
        const row = document.createElement("label");
        row.append(slider.name, input);
        const entry = { slider, row, input, last: 0 };
        input.addEventListener("input", () => {
          const [item] = tool.chosen;
          if (!item) return;
          if (!edit.busy) edit.begin();
          const value = Number(input.value);
          slider.write(value, entry.last, item);
          entry.last = value;
        });
        input.addEventListener("change", edit.finish);
        return entry;
      }),
    };
    amounts.hidden = !handle;
    forms.hidden = !handle?.forms;
    amounts.replaceChildren(...(open?.inputs.map(({ row }) => row) ?? []));
    for (const { button } of handles) button.setAttribute("aria-pressed", String(button === handle?.button));
  };
  show(undefined);

  const refresh = (chosen: readonly Item[]) => {
    const [item] = chosen as [Item];
    const several = chosen.length > 1;
    bar.classList.toggle("several", several);
    // A plant this young has nothing to cut yet.
    trim.hidden = several || !isPlant(item.kind) || growthAt(item.age) < TRIMMABLE;
    mossy.hidden = chosen.every(({ kind }) => isPlant(kind));
    group.hidden = !several && !tool.grouped;
    group.setAttribute("aria-pressed", String(tool.grouped));
    for (const { form, button } of formButtons) {
      button.setAttribute("aria-pressed", String(form === (item.cut?.form ?? null)));
    }
    // While one is held it already shows what the player asked for.
    if (!open || edit.busy) return;
    for (const entry of open.inputs) {
      entry.row.hidden = !(entry.slider.for?.(item) ?? true);
      const [least, most] = entry.slider.range(item);
      const value = entry.slider.read(item);
      entry.input.min = String(least);
      entry.input.max = String(most);
      entry.input.value = String(value);
      entry.last = value;
    }
  };

  for (const handle of handles) {
    const { button, drag } = handle;
    let [fromX, fromY] = [0, 0];
    button.addEventListener("pointerdown", (event) => {
      edit.begin();
      [fromX, fromY, dragged] = [event.clientX, event.clientY, false];
      turned = 0;
      button.setPointerCapture(event.pointerId);
    });
    button.addEventListener("pointermove", (event) => {
      if (!edit.busy || !button.hasPointerCapture(event.pointerId)) return;
      // Not every browser says how far a finger has moved since the last time.
      const [right, down] = [event.clientX - fromX, event.clientY - fromY];
      // Until it is clearly a drag, a click that slips a little changes nothing.
      if (!dragged && Math.hypot(right, down) <= slopOf(event)) return;
      dragged = true;
      [fromX, fromY] = [event.clientX, event.clientY];
      drag(right, down);
    });
    button.addEventListener("pointerup", edit.finish);
    button.addEventListener("pointercancel", edit.finish);
    button.addEventListener("click", () => {
      if (!dragged) show(open?.handle === handle ? undefined : handle);
      dragged = false;
    });
    button.addEventListener("keydown", (event) => {
      const [right, up] = { ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowLeft: [-1, 0], ArrowDown: [0, -1] }[event.key] ?? [];
      if (right === undefined || up === undefined) return;
      event.preventDefault();
      // Only tilting tells the two directions apart.
      const along = right + up;
      edit.brief(() => (button.id === "tilt" ? drag(right * 8, -up * 8) : drag(along * 12, -along * 12)));
    });
  }
  // What was used with the pointer gives the arrow keys back to the chosen things. Reached with Tab, it keeps them.
  let pressed = false;
  bar.addEventListener("pointerdown", () => void (pressed = true));
  for (const end of ["pointerup", "pointercancel"] as const) {
    window.addEventListener(end, () => {
      if (!pressed) return;
      pressed = false;
      // Only after the click and the slider's own change have come.
      window.setTimeout(() => {
        const { activeElement } = document;
        if (activeElement instanceof HTMLElement && bar.contains(activeElement)) activeElement.blur();
      });
    });
  }
  createMoreButton(button("more-handles"), "terrarium.tools.things", (open) => {
    bar.classList.toggle("all", open);
    if (!open) show(undefined);
  });
  button("copy").addEventListener("click", tool.copy);
  button("another").addEventListener("click", () => void edit.another());
  group.addEventListener("click", tool.group);
  button("remove").addEventListener("click", tool.remove);

  /** What stands at the top of the window, which the bar stays under where it can. */
  const above = [...document.querySelectorAll<HTMLElement>(".jar > summary, #views, .time > summary")];
  /** How far down those reach that the bar would come over, from this place to the left of it to that one to the right. */
  const reach = (left: number, right: number) =>
    above.reduce((lowest, element) => {
      const box = element.getBoundingClientRect();
      // Whatever is open there is taller, and is left before the bar is used again.
      const under = box.height > 0 && box.height <= CORNER && box.left < right + 8 && box.right > left - 8;
      return under ? Math.max(lowest, box.bottom) : lowest;
    }, 0);

  const top = new THREE.Vector3();
  const middle = new THREE.Vector3();
  return {
    /** Keeps the bar above what is chosen as the camera or the things move. */
    follow() {
      const { chosen } = tool;
      bar.hidden = chosen.length === 0 || tool.dragging || tool.quiet;
      const now = chosen.map(({ id }) => id).join();
      // A drag can choose things as it begins. Closing the sliders would end its step while it still goes on.
      if (tool.dragging) return;
      if (now !== shownFor) show(undefined);
      shownFor = now;
      if (bar.hidden) return;
      refresh(chosen);
      // It stands right where one looks to see how tall something gets.
      bar.classList.toggle("faint", edit.doing === "Resized");
      // It stays where it is while a handle is held, so that it does not slip from under the pointer.
      if (edit.busy) return;
      middle.set(0, -Infinity, 0);
      for (const { id } of chosen) {
        if (!view.topOf(id, top)) return;
        middle.x += top.x / chosen.length;
        middle.z += top.z / chosen.length;
        middle.y = Math.max(middle.y, top.y);
      }
      middle.project(camera);
      const x = ((middle.x + 1) / 2) * window.innerWidth;
      const y = ((1 - middle.y) / 2) * window.innerHeight;
      const half = bar.offsetWidth / 2 + 12;
      const least = bar.offsetHeight + 16;
      // On a phone held sideways there is no room above, and the thing itself would be hidden. There is room beside it.
      const beside = window.innerHeight <= LOW && y - 22 < least;
      const side = x + half + BESIDE > window.innerWidth - half ? -1 : 1;
      const left = Math.min(Math.max(beside ? x + side * (half + BESIDE) : x, half), window.innerWidth - half);
      const lowest = window.innerHeight - 100;
      const free = Math.min(bar.offsetHeight + 8 + reach(left - half + 12, left + half - 12), lowest);
      bar.style.left = `${left}px`;
      bar.style.top = `${Math.min(Math.max(beside ? y + bar.offsetHeight / 2 : y - 22, least, free), lowest)}px`;
    },
  };
}
