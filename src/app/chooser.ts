import { landscapeOf, LANDSCAPE_GROUPS, LANDSCAPES, vesselOf } from "../landscape";
import { TANK } from "../sim/tank";
import type { JarState } from "../sim/state";
import type { Vessel } from "../sim/vessel";
import { VESSELS } from "../sim/vessels";
import { keep, readKept } from "./kept";
import { inMood, MOODS, OFFERED, START_HERE, surprise } from "./moods";
import { groupSheet, landscapeSheet, moodSheet, START } from "./sheets";
import { showSmall } from "./smallPictures";
import type { Shelved } from "./storage";

interface Options {
  shelf(): Shelved[];
  /** Shows all jars on the shelf. False means that it could not be shown. */
  seeShelf(): boolean;
  /** Starts a new jar in this landscape, with or without what stands in its picture. */
  start(name: string, vessel: Vessel, planted: boolean): void;
  /** Opens a jar from the shelf. */
  take(jar: Shelved): void;
  /** Gives the present jar this landscape. */
  change(name: string): void;
  /** The landscape of the present jar. */
  current(): string;
  /** Whether an aquarium can be chosen too. */
  offersTank(): boolean;
  /** Whether a planted jar starts younger than its picture shows it. */
  startsYoung(): boolean;
}

/** On the bench this many moods show at once, and the others behind "More". */
const FIRST_MOODS = 5;

const BEGIN = "terrarium.begin";

const SVG = "http://www.w3.org/2000/svg";

const YOUNG = "It starts young, and grows into its picture in about a week.";

const TEXT = {
  new: { title: "Start a new jar", note: "Pick a glass, then a landscape. The jar you have now is kept, and keeps growing.", short: "The jar you have now is kept, and keeps growing." },
  change: { title: "Change the landscape", note: "Only the ground's look and the light change. Nothing moves.", short: "Only the ground's look and the light change. Nothing moves." },
};

/** Pictures of every landscape to choose from, and of the jars the player already has. */
export function createChooser({ shelf, seeShelf, start, take, change, current, offersTank, startsYoung }: Options) {
  const dialog = document.querySelector<HTMLDialogElement>("#chooser")!;
  const title = document.querySelector<HTMLElement>("#chooser-title")!;
  const note = document.querySelector<HTMLElement>("#chooser-note")!;
  const young = document.createElement("span");
  young.textContent = YOUNG;
  const moods = document.querySelector<HTMLElement>("#chooser-moods")!;
  const list = document.querySelector<HTMLElement>("#chooser-list")!;

  const vessels = document.querySelector<HTMLElement>("#chooser-vessels")!;
  /** Undefined for the one each landscape is pictured in. */
  let vessel: Vessel | undefined;
  // On the bench the glasses are folded away behind the one that is chosen, so that the pictures come first.
  const glass = document.createElement("button");
  glass.type = "button";
  glass.id = "chooser-glass";
  glass.title = "Which glass the new jar has";
  const showGlasses = (shown: boolean) => {
    glass.setAttribute("aria-expanded", String(shown));
    dialog.classList.toggle("glasses", shown);
  };
  glass.addEventListener("click", () => showGlasses(!dialog.classList.contains("glasses")));
  vessels.before(glass);
  const buttons = [undefined, ...VESSELS.values()].map((one) => {
    const button = document.createElement("button");
    button.type = "button";
    button.append(one ? drawVessel(one) : drawPicture(), one?.label ?? "As pictured");
    button.addEventListener("click", () => {
      pickVessel(one);
      showGlasses(false);
    });
    vessels.append(button);
    return { one, button };
  });
  function pickVessel(next: Vessel | undefined) {
    vessel = next;
    for (const { one, button } of buttons) button.setAttribute("aria-pressed", String(one === vessel));
    glass.replaceChildren(vessel ? drawVessel(vessel) : drawPicture(), vessel?.label ?? "As pictured");
  }

  const begin = document.querySelector<HTMLElement>("#chooser-begin")!;
  const beginnings = [...begin.querySelectorAll<HTMLButtonElement>("button")];
  /** Planted, as the pictures promise, until the player chooses otherwise. */
  let planted = readKept(BEGIN) !== "empty";
  const showBegin = () => {
    young.hidden = !planted || !startsYoung();
    for (const button of beginnings) button.setAttribute("aria-pressed", String((button.dataset.begin === "planted") === planted));
  };
  for (const button of beginnings) {
    button.addEventListener("click", () => {
      planted = button.dataset.begin === "planted";
      keep(BEGIN, button.dataset.begin!);
      showBegin();
    });
  }

  document.querySelector("#chooser-close")!.addEventListener("click", () => dialog.close());
  // A click beside it lands on the dialog itself.
  dialog.addEventListener("click", ({ target }) => {
    if (target === dialog) dialog.close();
  });
  // Shortcuts of the game shouldn't reach the jar behind it.
  dialog.addEventListener("keydown", (event) => event.stopPropagation());

  const section = (heading: string, cards: HTMLElement[], large = false): HTMLElement => {
    const part = document.createElement("section");
    const name = document.createElement("h3");
    name.textContent = heading;
    const grid = document.createElement("div");
    grid.className = "cards";
    grid.append(...cards);
    grid.classList.toggle("large", large);
    part.append(...(heading ? [name] : []), grid);
    return part;
  };

  // On the bench, one window does both.
  const what = document.createElement("div");
  what.id = "chooser-what";
  what.setAttribute("role", "group");
  what.setAttribute("aria-label", "Which jar it is for");
  const modes = (["new", "change"] as const).map((mode) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = mode === "new" ? "A new jar" : "This jar";
    button.addEventListener("click", () => show(mode));
    what.append(button);
    return { mode, button };
  });
  title.after(what);

  const choose = (mode: "new" | "change", name: string) => {
    dialog.close();
    if (mode === "new") start(name, vessel ?? vesselOf(name), planted);
    else change(name);
  };

  const show = (mode: "new" | "change") => {
    for (const one of modes) one.button.setAttribute("aria-pressed", String(one.mode === mode));
    title.textContent = TEXT[mode].title;
    note.textContent = `${document.body.classList.contains("benched") ? TEXT[mode].short : TEXT[mode].note} `;
    if (mode === "new") note.append(young);
    vessels.hidden = begin.hidden = glass.hidden = mode !== "new";
    showBegin();
    for (const { one, button } of buttons) button.hidden = one === TANK && !offersTank();
    pickVessel(undefined);
    showGlasses(false);
    /** `part` is where in this window it shows. */
    const card = (part: string) => (name: string): HTMLElement => {
      const { label, feel } = landscapeOf(name);
      const made = createCard(name, label, feel, () => choose(mode, name), landscapeSheet(part, name));
      if (mode === "change" && name === current()) made.setAttribute("aria-current", "true");
      return made;
    };
    const kept = mode === "new" ? shelf() : [];
    const jars = kept.map((jar) =>
      createCard(jar.state.landscape, landscapeOf(jar.state.landscape).label, describe(jar.state), () => {
        dialog.close();
        take(jar);
      }),
    );
    const all = () =>
      LANDSCAPE_GROUPS.flatMap((group) => {
        const names = [...OFFERED].filter(([, landscape]) => landscape.group === group).map(([name]) => name);
        return names.length ? [section(group, names.map(card(groupSheet(group))))] : [];
      });

    const chips: HTMLButtonElement[] = [];
    const chip = (label: string, parts: () => HTMLElement[], title = "") => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = label;
      button.title = title;
      button.addEventListener("click", () => {
        for (const one of chips) one.setAttribute("aria-pressed", String(one === button));
        list.replaceChildren(...parts());
        list.scrollTop = 0;
      });
      chips.push(button);
    };
    chip("Start here", () => [section("", START_HERE.map(card(START)), true)], "Twelve that are nothing alike");
    // The shelf shows them better. The list is for when that fails.
    const others = () => {
      dialog.close();
      if (seeShelf()) return [];
      dialog.showModal();
      return [section("", jars, true)];
    };
    // The bench has the shelf in the menu of the jar.
    if (jars.length && !document.body.classList.contains("benched")) chip("Your other jars", others, "All of them, on the shelf");
    for (const mood of MOODS) chip(mood.label, () => [section("", inMood(mood).map(card(moodSheet(mood.label))), true)]);
    chip(`All ${OFFERED.size}`, all);

    const surpriseMe = document.createElement("button");
    surpriseMe.type = "button";
    surpriseMe.id = "surprise";
    surpriseMe.textContent = "Surprise me";
    surpriseMe.addEventListener("click", () => choose(mode, surprise(current(), chips.find((one) => one.getAttribute("aria-pressed") === "true")?.textContent ?? undefined, Math.random)));
    const moreMoods = document.createElement("button");
    moreMoods.type = "button";
    moreMoods.id = "more-moods";
    moreMoods.textContent = "More…";
    moreMoods.addEventListener("click", () => {
      moods.classList.add("all");
      chips[FIRST_MOODS]?.focus();
    });
    for (const one of chips.slice(FIRST_MOODS, -1)) one.classList.add("later");
    moods.classList.remove("all");
    moods.replaceChildren(...chips, moreMoods, surpriseMe);
    chips[0]!.click();
  };

  return {
    open(mode: "new" | "change") {
      show(mode);
      dialog.showModal();
      list.scrollTop = 0;
    },
  };
}

function createCard(landscape: string, label: string, detail: string, choose: () => void, sheet?: string): HTMLButtonElement {
  const card = document.createElement("button");
  card.type = "button";
  card.className = "card";
  const picture = document.createElement("img");
  picture.alt = "";
  picture.loading = "lazy";
  picture.width = picture.height = 300;
  if (sheet) showSmall(picture, "landscapes", landscape, sheet);
  else picture.src = `landscapes/${LANDSCAPES.has(landscape) ? landscape : "forest"}.webp`;
  const name = document.createElement("strong");
  name.textContent = label;
  const text = document.createElement("span");
  text.textContent = detail;
  card.append(picture, name, text);
  card.addEventListener("click", choose);
  return card;
}

/** A small picture frame, for leaving the vessel to the landscape. */
function drawPicture(): SVGSVGElement {
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("viewBox", "-1.95 -3.3 3.9 3.6");
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = `<path class="ground" d="M-1.4-.9l.9-.9.7.6.6-.5.6.7V0h-2.8z" /><rect x="-1.4" y="-2.8" width="2.8" height="2.8" rx=".4" /><circle cx=".55" cy="-2.05" r=".25" />`;
  return svg;
}

/** A line drawing of a vessel with some ground in it, to scale with the others. */
function drawVessel({ core, outer, base = 0 }: Vessel): SVGSVGElement {
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("viewBox", "-1.95 -3.3 3.9 3.6");
  svg.setAttribute("aria-hidden", "true");
  const draw = (shape: "polygon" | "polyline", points: Vessel["outer"], className: string) => {
    const right = points.map(([r, y]) => [core.x + r, y] as const);
    const both = [...right.map(([x, y]) => [-x, y] as const).reverse(), ...right];
    const line = document.createElementNS(SVG, shape);
    line.setAttribute("points", both.map(([x, y]) => `${x.toFixed(3)},${(-y).toFixed(3)}`).join(" "));
    line.setAttribute("class", className);
    svg.append(line);
  };
  draw("polygon", outer.filter(([, y]) => y < 0.45), "ground");
  draw("polyline", outer, "glass");
  if (base) draw("polyline", [[1.4, -base], [1.4, -0.02]], "glass");
  return svg;
}

/** Such as "12 things, from 3 December". */
export function describe({ items: { length: things }, layers, lastSeen }: JarState): string {
  const day = new Date(lastSeen).toLocaleDateString("en-GB", { day: "numeric", month: "long" });
  return `${things === 0 ? (layers.length > 0 ? "Only ground so far" : "Still empty") : things === 1 ? "1 thing" : `${things} things`}, from ${day}`;
}
