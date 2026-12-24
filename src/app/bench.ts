import * as THREE from "three";
import { LANDSCAPES, landscapeOf } from "../landscape";
import { lifeOf } from "../sim/life";
import type { JarState } from "../sim/state";
import { ageOf } from "./age";
import type { GroundTools } from "./groundTools";
import { START_HERE } from "./moods";
import { createMoreButton } from "./moreButton";
import { nameOfJar } from "./names";
import { createNaming } from "./naming";
import { toolPicture } from "./toolPictures";

interface Options {
  state: JarState;
  ground: GroundTools;
  /** Whether there is anything to do with water. */
  hasWater: boolean;
  /** How long the player was away, in milliseconds. */
  away: number;
  /** Whether the jar is still showing something, such as what grew. */
  waits(): boolean;
  /** Moves the jar up by some pixels. */
  raise(pixels: number): void;
  /** Whether plants are on their way into the jar. */
  planting(): boolean;
}

const DRAWERS = {
  plant: "Things to put in the jar",
  ground: "Shape the ground, pour and paint (S)",
  water: "Mist, and how high the water stands",
  time: "The hour, the season and growing ahead",
} as const;
type Drawer = keyof typeof DRAWERS;

/** The picture of the jar in the corner, in pixels: 46 on a sharp screen. */
const PORTRAIT = 138;

/** The tools that do most of the work. The others do nearly the same in another way, and wait behind "More". */
const FIRST_BRUSHES = ["spoon", "rake", "path", "pull", "smooth", "pour"];
const DOTS = `<svg class="tool" viewBox="0 0 38 38" aria-hidden="true"><g fill="currentColor"><circle cx="10" cy="19" r="2.6" /><circle cx="19" cy="19" r="2.6" /><circle cx="28" cy="19" r="2.6" /></g></svg>`;

/** This much at the bottom of the window is free without moving the jar, and it moves by this part of the rest. */
const FREE = 78;
const PART = 0.7;
/** Further up, the rim of the jar would leave the window. */
const MOST = 150;

const SETTINGS = `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 6h7M14 6h3M3 14h3M10 14h7" /><circle cx="12" cy="6" r="2" /><circle cx="8" cy="14" r="2" /></svg>`;

const find = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;

function make<K extends keyof HTMLElementTagNameMap>(tag: K, id = "", label = ""): HTMLElementTagNameMap[K] {
  const made = document.createElement(tag);
  if (id) made.id = id;
  if (label) made.setAttribute("aria-label", label);
  return made;
}

/**
 * One tray at the bottom with pictures, and drawers for what lies in it. It
 * makes no controls of its own: it gathers those of the page, which go on
 * working as they did, so that both ways of showing them can live side by side.
 */
export function createBench({ state, ground, hasWater, away, waits, raise, planting }: Options) {
  document.body.classList.add("benched");
  const bench = make("div", "bench", "Tools");
  // "all" shows the brushes that wait behind three dots in the bar.
  bench.className = "bar all";
  bench.setAttribute("role", "toolbar");
  const tabs = make("div", "bench-drawers", "Drawers");
  const tray = make("div", "bench-tray");
  const ends = make("div", "bench-ends", "Steps");
  for (const group of [tabs, ends]) group.setAttribute("role", "group");
  bench.append(tabs, tray, ends);

  const pane = (...inside: Element[]) => {
    const made = make("div");
    made.className = "pane";
    made.append(...inside);
    tray.append(made);
    return made;
  };
  /** Shows a button of the page as one of the real things on the bench. */
  const pictured = (button: HTMLElement, picture: string): HTMLElement => {
    button.classList.add("thing");
    button.insertAdjacentHTML("afterbegin", toolPicture(picture));
    return button;
  };

  const oldBar = find("#items").closest<HTMLElement>(".bar")!;
  const seeAll = find("#more");
  seeAll.textContent = "See all";
  // On a phone the keyboard covers the place below the pictures.
  find("#groups").after(find("#none"));
  // The tray fades at its edge, and would do so to the catalogue as well.
  bench.append(find("#catalogue"));
  for (const button of document.querySelectorAll<HTMLElement>("#brushes button")) pictured(button, button.dataset.brush ?? "");
  // The rest stand in a row of their own, behind the button that shows them.
  const brushes = find("#brushes");
  const others = make("div", "other-brushes", "More brushes");
  others.setAttribute("role", "group");
  // Without the spoon, digging has no other tool.
  const first = brushes.querySelector("[data-brush=spoon]") ? FIRST_BRUSHES : ["lower", ...FIRST_BRUSHES];
  const all = [...brushes.querySelectorAll<HTMLElement>("button")];
  brushes.append(...first.flatMap((name) => all.filter(({ dataset }) => dataset.brush === name)));
  others.append(...all.filter(({ dataset }) => !first.includes(dataset.brush ?? "")));
  const moreBrushes = make("button", "bench-more-brushes");
  moreBrushes.type = "button";
  moreBrushes.className = "thing";
  createMoreButton(moreBrushes, "terrarium.bench.ground", (open) => {
    others.classList.toggle("open", open);
    moreBrushes.innerHTML = DOTS;
    moreBrushes.append(open ? "Fewer" : "More");
    moreBrushes.title = open ? "Only the tools that do most of the work" : "Dig, raise, flatten, paint and scatter";
  });
  const water = find("#water-label");
  const panes: Record<Drawer, HTMLElement> = {
    plant: pane(find("#items")),
    ground: pane(brushes, pictured(find("#pour-layers"), "stick"), moreBrushes, others),
    water: pane(pictured(find("#mist"), "mister"), water),
    time: pane(find("#hour"), find("#season"), find("[aria-label='Jump ahead']")),
  };
  // Beside the tray and not in it, because on a phone it would be out of sight.
  ends.append(seeAll, find("#undo"), find("#redo"), find("#steps").parentElement!);
  oldBar.before(bench);
  oldBar.hidden = true;

  let open: Drawer = "plant";
  const drawers = (Object.keys(DRAWERS) as Drawer[]).map((name) => {
    const button = make("button");
    button.type = "button";
    button.className = "drawer";
    button.title = DRAWERS[name];
    button.innerHTML = toolPicture(name);
    button.append(name[0]!.toUpperCase() + name.slice(1));
    button.hidden = name === "water" && !hasWater;
    button.addEventListener("click", () => {
      // Opening a drawer takes the first tool out of it, and puts away what was in hand from another.
      if (name === "ground") ground.shape(true);
      else ground.shape(false);
      if (name === "water") ground.mist(true);
      // Only now, because putting tools away brings the drawer of the last one forward for a moment.
      open = name;
      tray.scrollLeft = 0;
      refresh();
    });
    tabs.append(button);
    return { name, button };
  });
  // The brushes stay in sight while layers are poured, and choosing one takes it in hand again.
  // With the spoon, the material only matters for a click that adds some, so the others wait behind the chosen one.
  const panel = find("#ground");
  find("#materials").addEventListener("click", () => panel.classList.toggle("choosing"));
  /** On a narrow screen the tools go on beyond the edge, and one taken by its key may lie there. */
  const inSight = new MutationObserver((changes) => {
    for (const { target } of changes) {
      if (target instanceof HTMLElement && target.getAttribute("aria-pressed") === "true") target.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  });
  for (const row of [brushes, others]) {
    inSight.observe(row, { subtree: true, attributeFilter: ["aria-pressed"] });
    row.addEventListener("click", () => {
      panel.classList.remove("choosing");
      if (!isInHand("#shape-ground")) ground.shape(true);
    });
  }

  // The jar's own label, in the corner.
  const jar = find<HTMLDetailsElement>(".jar");
  const label = jar.querySelector("summary")!;
  const picture = make("img");
  picture.alt = "";
  const portrait = make("canvas");
  [portrait.width, portrait.height, portrait.hidden] = [PORTRAIT, PORTRAIT, true];
  portrait.setAttribute("aria-hidden", "true");
  const [name, age] = [make("strong"), make("span")];
  const words = make("span");
  words.append(name, age);
  label.replaceChildren(picture, portrait, words);
  label.title = "This jar, showing it to somebody, and your other jars";
  const fresh = find("#new-jar");
  const few = make("span");
  few.className = "few";
  for (const landscape of START_HERE.slice(1, 4)) {
    const one = make("img");
    one.src = `landscapes/${landscape}.webp`;
    one.alt = "";
    few.append(one);
  }
  fresh.replaceChildren(few, "New jar or landscape");
  createNaming({ state, away, waits, menu: jar, renamed: refresh });

  // Watching the jar grow is one more way to look back, beside its story. Without that, it is with the film.
  const watch = find<HTMLButtonElement>("#watch");
  const looksBack = !find("#remember").parentElement!.hidden;
  find(looksBack ? "#pages-save" : "#photo-film").after(watch);
  watch.addEventListener("click", () => find(looksBack ? "#pages-close" : "#photo-done").click(), { capture: true });

  // Everything that is seldom needed.
  const settings = find<HTMLDetailsElement>(".time");
  const gear = settings.querySelector("summary")!;
  gear.innerHTML = SETTINGS;
  gear.title = document.body.classList.contains("together") ? "Sound, copies, precise tools and keys" : "Sound, copies, precise tools, keys, how fast it grows, and what is still being tried";
  gear.setAttribute("aria-label", "Settings");
  const precise = find("#precise");
  const emptied = precise.parentElement!;
  const usual = make("div", "", "Settings");
  usual.setAttribute("role", "group");
  find("#sound").append("Sound");
  find("#view-help").append("Keys");
  usual.append(find("#sound"), precise, find("#view-help"));
  emptied.remove();
  const pace = make("h3");
  pace.textContent = "How fast it grows";
  find("[aria-label='Speed']").prepend(pace);
  // A copy is for safety, which is no part of tending a jar.
  const copies = find("[aria-label='Copies']");
  gear.after(usual, copies, find("#jar-message"));

  // Like any menu, they close when the player turns to something else, and only one is open.
  window.addEventListener(
    "pointerdown",
    ({ target }) => {
      for (const menu of [jar, settings]) if (!(target instanceof Node && menu.contains(target))) menu.open = false;
    },
    { capture: true },
  );

  const isInHand = (button: string) => find(button).getAttribute("aria-pressed") === "true";
  const panels = ["#ground", "#layers", "#misting", "#snipping"].map((id) => find(id));
  /** Moves the jar up as far as the bench and what stands above it need. */
  const makeRoom = () => {
    // A picture is taken without the bench, and has its own idea of where the jar should be.
    if (document.body.matches(".photographing, .shelving")) return;
    const top = Math.min(...[bench, ...panels].filter((one) => one.offsetHeight > 0).map((one) => one.getBoundingClientRect().top));
    document.body.style.setProperty("--bench-top", `${Math.round(window.innerHeight - bench.getBoundingClientRect().top)}px`);
    // What a tool needs to know stands above the bench, and lines for the player above both.
    document.body.style.setProperty("--words-from", `${Math.round(window.innerHeight - top)}px`);
    raise(Math.min(Math.max(window.innerHeight - top - FREE, 0) * PART, MOST));
  };
  const sized = new ResizeObserver(makeRoom);
  for (const one of [bench, ...panels]) sized.observe(one);
  window.addEventListener("resize", makeRoom);
  // Back from taking a picture or from the shelf.
  const turned = () => {
    if (document.body.matches(".photographing, .remembering")) watch.disabled = lifeOf(state.items) === undefined;
    makeRoom();
  };
  new MutationObserver(turned).observe(document.body, { attributeFilter: ["class"] });

  function refresh() {
    // Keys and other tools can take something in hand as well, and the drawers follow.
    if (isInHand("#mist")) open = "water";
    else if (ground.inHand()) open = "ground";
    else if (open === "ground") open = "plant";
    seeAll.hidden = open !== "plant";
    bench.dataset.brushing = String(isInHand("#shape-ground"));
    for (const { name, button } of drawers) {
      button.setAttribute("aria-pressed", String(name === open));
      panes[name].hidden = name !== open;
    }
    const landscape = LANDSCAPES.has(state.landscape) ? state.landscape : START_HERE[0]!;
    const shown = `landscapes/${landscape}.webp`;
    if (picture.getAttribute("src") !== shown) picture.src = shown;
    show(name, nameOfJar(state.seed) || landscapeOf(state.landscape).label);
    show(age, ageOf(state, planting()));
  }
  refresh();

  return {
    refresh,
    /**
     * Copies the jar from what was just drawn into its label. It has to follow
     * at once, because the browser clears the drawing afterwards.
     */
    portray(drawing: HTMLCanvasElement, camera: THREE.Camera) {
      const { rim, half } = state.soil.vessel;
      const middle = new THREE.Vector3(0, rim / 2, 0);
      const reach = Math.max(rim / 2, half.x) * 1.15;
      const above = new THREE.Vector3(0, reach, 0).applyQuaternion(camera.quaternion).add(middle).project(camera);
      const at = middle.project(camera);
      const side = Math.min(Math.abs(above.y - at.y) * drawing.height, drawing.width, drawing.height);
      const within = (center: number, size: number) => Math.min(Math.max(center - side / 2, 0), size - side);
      const x = within(((at.x + 1) / 2) * drawing.width, drawing.width);
      const y = within(((1 - at.y) / 2) * drawing.height, drawing.height);
      portrait.getContext("2d")!.drawImage(drawing, x, y, side, side, 0, 0, PORTRAIT, PORTRAIT);
      portrait.hidden = false;
      picture.hidden = true;
      // The first words were written before the jar had caught up with the time away.
      show(age, ageOf(state, planting()));
    },
  };
}

/** Writing the same words again would still make the browser lay out the page. */
function show(element: HTMLElement, text: string) {
  if (element.textContent !== text) element.textContent = text;
}
