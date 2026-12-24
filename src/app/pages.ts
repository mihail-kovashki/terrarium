import { landscapeOf, type Landscape } from "../landscape";
import { askCalm } from "../render/calm";
import { atHour } from "../render/daylight";
import { loadGlass } from "../render/glass";
import { createPortraits } from "../render/portrait";
import { seasonFelt } from "../render/seasons";
import { loadModels } from "../render/shape";
import { DAY_MS } from "../sim/growth";
import { jarOn, MOST_WORDS } from "../sim/pages";
import type { Hand } from "../sim/hands";
import type { JarState } from "../sim/state";
import { storyOf, type Chapter } from "../sim/story";
import type { Cover } from "./covers";
import type { Game } from "./game";
import { foundDoor } from "./doors";
import { download } from "./download";
import type { Extra } from "./extras/extra";
import { nameOfJar } from "./names";
import { drawStory } from "./storyPicture";
import { sayPlanted, sentence, whatDid } from "./tidingWords";

/** Pixels to a unit. They are shown larger than on the shelf. */
const SCALE = 300;
/** The small one that lies beside the jar once. */
const PRINT_SCALE = 100;
/** A quiet moment between two pictures, in milliseconds, so that writing and turning pages stay quick. */
const PAUSE = 60;
/** The pictures run from the morning of the first day to the evening of today, in hours. Those between are spread over these. */
const HOURS = { first: 7.4, from: 10, to: 17.2, last: 18.7 } as const;
/** Milliseconds of work before the page gets a turn. */
const WORK = 8;

interface Leaf {
  title: string;
  note: string;
  jar: JarState;
  /** The hour of the day it is shown in. */
  hour: number;
  /** What happened there, until the player writes something of their own. */
  line: string;
  read(): string;
  /** Without it, there is nothing to write on. */
  write?: ((words: string) => void) | undefined;
  picture: HTMLImageElement;
  small: HTMLImageElement;
  tab: HTMLButtonElement;
}

/**
 * What is behind the label of a jar: how it looked after a day, a week, a month
 * and each year, how it looks today, and a few words for each. It opens only
 * when asked, and says nothing about pages that are missing or still to come.
 * The best of it can be saved as one picture.
 */
export function createPages({ renderer, state, look, putDown, dress, changed, atDusk }: Game): { cover: Cover; firstDay: NonNullable<Extra["firstDay"]> } {
  const page = document.querySelector<HTMLElement>("#pages")!;
  const find = <E extends HTMLElement>(id: string) => page.querySelector<E>(`#pages-${id}`)!;
  const [stage, title, name, note] = [find("stage"), find("title"), find("name"), find("note")];
  const save = find<HTMLButtonElement>("save");
  const words = find<HTMLTextAreaElement>("words");
  const strip = find("strip");
  const hands = find("hands");
  const button = document.querySelector<HTMLButtonElement>("#remember")!;
  const calm = askCalm();
  words.maxLength = MOST_WORDS;
  button.parentElement!.hidden = false;

  let open = false;
  /** Counts up each time it opens, so that work for an earlier time stops. */
  let visit = 0;
  let leaves: Leaf[] = [];
  let chosen = 0;
  let addresses: string[] = [];
  /** What the saved picture shows, once it is known. */
  let story: { chapter: Chapter; leaf: Leaf }[] = [];

  const createLeaf = (rest: Pick<Leaf, "title" | "note" | "jar" | "hour" | "line" | "read" | "write">): Leaf => {
    const [picture, small] = [new Image(), new Image()];
    picture.alt = "";
    small.alt = "";
    const tab = document.createElement("button");
    tab.type = "button";
    const label = document.createElement("span");
    label.textContent = rest.title;
    tab.append(small, label);
    const leaf: Leaf = { ...rest, picture, small, tab };
    tab.addEventListener("click", () => choose(leaves.indexOf(leaf)));
    return leaf;
  };

  const choose = (at: number) => {
    const leaf = leaves[at];
    if (!leaf) return;
    chosen = at;
    title.textContent = leaf.title;
    note.textContent = leaf.note;
    words.value = leaf.read();
    // They belong to the jar as it is today, and not to one of its days.
    hands.hidden = state.hands.length === 0 || at < leaves.length - 1;
    if (!hands.hidden) showHands(hands.querySelector("ol")!, state.hands);
    words.placeholder = leaf.line || "A few words…";
    words.readOnly = !leaf.write;
    leaves.forEach(({ picture, tab }, i) => {
      picture.classList.toggle("shown", i === at);
      if (i === at) tab.setAttribute("aria-current", "true");
      else tab.removeAttribute("aria-current");
    });
    leaf.tab.scrollIntoView({ block: "nearest", inline: "nearest", behavior: calm.matches ? "auto" : "smooth" });
    const { backdrop } = lookOf(leaf);
    const { top, bottom } = typeof backdrop === "string" ? { top: backdrop, bottom: backdrop } : backdrop;
    page.style.setProperty("--top", top);
    page.style.setProperty("--bottom", bottom);
  };

  const lay = () => {
    stage.replaceChildren(...leaves.map(({ picture }) => picture));
    strip.replaceChildren(...leaves.map(({ tab }) => tab));
    // One picture needs no row to choose from.
    strip.hidden = leaves.length < 2;
  };

  /** Finds out what happened between the pages, and puts the best of it among them. */
  const tell = async (still: () => boolean) => {
    const work = storyOf(state, seasonFelt(landscapeOf(state.landscape), "summer"));
    const pages = state.pages.length;
    const [own, today] = [leaves.slice(0, pages), leaves[pages]!];
    let started = performance.now();
    for (;;) {
      const { done, value } = work.next();
      if (done) {
        story = value.map((chapter, i) => {
          const { kind, page, day, jar, tiding } = chapter;
          const line = tiding ? sentence(whatDid(tiding, jar.items)) : kind === "page" && i === 0 && !state.pages[0]!.guessed ? sayPlanted(new Date(state.lastSeen - state.age), new Date(state.lastSeen)) : "";
          const leaf = kind === "today" ? today : page !== undefined ? own[page]! : createLeaf({ title: `Day ${Math.round(day)}`, note: oldAt(Math.round(day)), jar, hour: 0, line, read: () => "" });
          leaf.line = line;
          return { chapter, leaf };
        });
        break;
      }
      if (performance.now() - started < WORK) continue;
      await new Promise((next) => window.setTimeout(next));
      if (!still()) return;
      started = performance.now();
    }
    const shown = leaves[chosen]!;
    const dayOf = (leaf: Leaf) => leaf.jar.age;
    leaves = [...new Set([...leaves, ...story.map(({ leaf }) => leaf)])].sort((a, b) => dayOf(a) - dayOf(b));
    // The first and the last keep their hours, because one of them may be drawn already.
    story.slice(1, -1).forEach(({ leaf }, i, { length }) => (leaf.hour = length < 2 ? (HOURS.from + HOURS.to) / 2 : HOURS.from + ((HOURS.to - HOURS.from) * i) / (length - 1)));
    leaves.forEach((leaf, i) => {
      if (i > 0 && !story.some((one) => one.leaf === leaf)) leaf.hour = Math.max(leaves[i - 1]!.hour, HOURS.from);
    });
    lay();
    choose(leaves.indexOf(shown));
  };

  /** The page on view is drawn first, and then the others from the latest back. */
  const draw = async () => {
    const mine = visit;
    const portraits = createPortraits(renderer);
    const still = () => open && mine === visit;
    let tallest = 0;
    const tried = new Set<Leaf>();
    for (;;) {
      if (!still()) break;
      if (tried.size === 1) await tell(still);
      if (!still()) break;
      const waiting = leaves.filter((leaf) => !tried.has(leaf));
      const leaf = waiting.includes(leaves[chosen]!) ? leaves[chosen]! : waiting.at(-1);
      if (!leaf) break;
      tried.add(leaf);
      try {
        await Promise.all([loadModels(leaf.jar.items.flatMap(({ model }) => model ?? [])), loadGlass(leaf.jar.soil.vessel)]);
        await new Promise((done) => window.setTimeout(done, PAUSE));
        if (!still()) break;
        const drawn = await portraits.draw(leaf.jar, still, SCALE, lookOf(leaf));
        if (!drawn) break;
        const blob = await new Promise<Blob | null>((done) => drawn.toBlob(done, "image/webp", 0.9));
        if (!still()) break;
        if (!blob) throw new Error("the picture is empty");
        const address = URL.createObjectURL(blob);
        addresses.push(address);
        leaf.picture.src = leaf.small.src = address;
        leaf.picture.dataset.tall = String(drawn.height);
        tallest = Math.max(tallest, drawn.height);
        // All have the same scale, so that only what has changed seems to change.
        for (const { picture } of leaves) picture.style.height = `${(100 * Number(picture.dataset.tall ?? 0)) / tallest}%`;
        await leaf.picture.decode();
        leaf.tab.classList.add("there");
        leaf.picture.classList.add("there");
      } catch (error) {
        console.warn("A page could not be drawn", error);
      }
    }
    portraits.rest();
    if (still()) save.hidden = story.filter(({ leaf }) => leaf.picture.naturalWidth > 0).length < 2;
    // The jar was dressed again when this closed, but a last picture may have come after that.
    if (!open) dress();
  };

  const show = (next: boolean) => {
    if (next === open) return;
    if (next) putDown();
    open = next;
    visit += 1;
    page.hidden = !open;
    document.body.classList.toggle("remembering", open);
    save.hidden = true;
    story = [];
    if (!open) {
      stage.replaceChildren();
      strip.replaceChildren();
      leaves = [];
      for (const address of addresses) URL.revokeObjectURL(address);
      addresses = [];
      dress();
      button.closest("details")?.querySelector("summary")?.focus();
      return;
    }
    foundDoor("first day");
    name.textContent = nameOfJar(state.seed) || landscapeOf(state.landscape).label;
    const known = state.pages.length;
    leaves = state.pages.map((kept, i) =>
      createLeaf({
        title: titleOf(kept.day),
        note: kept.guessed ? "Drawn from what still stands here" : oldAt(kept.day),
        jar: jarOn(kept, state),
        hour: i === 0 ? HOURS.first : HOURS.from,
        line: "",
        read: () => kept.words,
        write: (text) => void (kept.words = text),
      }),
    );
    leaves.push(
      createLeaf({
        title: "Today",
        note: oldAt(Math.floor(state.age / DAY_MS)),
        jar: atDusk(),
        hour: HOURS.last,
        line: "",
        // The jar may reach its next page while this is open, and takes the words along.
        read: () => state.pages[known]?.words ?? state.words,
        write(text) {
          const reached = state.pages[known];
          if (reached) reached.words = text;
          else state.words = text;
        },
      }),
    );
    lay();
    choose(leaves.length - 1);
    find("close").focus();
    void draw();
  };

  const storyButton = document.querySelector<HTMLButtonElement>("#tell-story")!;
  // On its first day there is no story yet.
  button.closest("details")!.addEventListener("toggle", () => void (storyButton.hidden = state.age < DAY_MS));
  for (const door of [button, storyButton]) {
    door.addEventListener("click", () => {
      button.closest("details")!.open = false;
      show(true);
    });
  }
  find("close").addEventListener("click", () => show(false));
  save.addEventListener("click", () => {
    const panels = story.filter(({ leaf }) => leaf.picture.naturalWidth > 0).map(({ chapter, leaf }) => ({
      title: chapter.kind === "today" ? `Today, day ${dayIn(chapter.day)}` : `Day ${dayIn(chapter.day)}`,
      line: leaf.read().trim() || leaf.line,
      look: lookOf(leaf),
      jar: leaf.picture,
    }));
    const called = name.textContent!;
    drawStory(called, panels, window.innerWidth < window.innerHeight).toBlob((blob) => blob && download(`${called.replace(/[^\p{L}\p{N} -]/gu, "").trim() || "terrarium"} - story.png`, blob));
  });
  words.addEventListener("input", () => {
    leaves[chosen]?.write?.(words.value);
    changed();
  });
  words.addEventListener("keydown", (event) => {
    // It is a label, so one paragraph is enough, and Enter means done.
    if (event.key === "Enter" && !event.isComposing) event.preventDefault();
    if ((event.key === "Enter" && !event.isComposing) || event.key === "Escape") words.blur();
    event.stopPropagation();
  });

  const cover: Cover = {
    get open() {
      return open;
    },
    /** While it is open, all keys are ours. */
    key({ key }: KeyboardEvent): boolean {
      if (!open) return false;
      if (key === "Escape") show(false);
      else if (key === "ArrowLeft") choose(chosen - 1);
      else if (key === "ArrowRight") choose(chosen + 1);
      return true;
    },
  };
  return {
    cover,
    firstDay: {
      async picture() {
        const jar = jarOn(state.pages[0]!, state);
        const portraits = createPortraits(renderer);
        try {
          await Promise.all([loadModels(jar.items.flatMap(({ model }) => model ?? [])), loadGlass(jar.soil.vessel)]);
          return await portraits.draw(jar, () => !open, PRINT_SCALE, look());
        } finally {
          portraits.rest();
          dress();
        }
      },
      open() {
        show(true);
        choose(0);
      },
    },
  };
}

/** Everybody who sent the jar on, with their line. Somebody else wrote these, so they are only ever text. */
function showHands(list: HTMLElement, hands: readonly Hand[]): void {
  list.replaceChildren(
    ...hands.map(({ name, words }) => {
      const entry = document.createElement("li");
      const who = document.createElement("strong");
      who.textContent = name || "Somebody";
      entry.append(who);
      if (words) entry.append(` ${words}`);
      return entry;
    }),
  );
  list.scrollTop = list.scrollHeight;
}

const lookOf = ({ jar, hour }: Leaf): Landscape => atHour(landscapeOf(jar.landscape), hour).look;
const dayIn = (days: number): number => Math.max(Math.round(days), 1);
const oldAt = (days: number): string => (days === 0 ? "Its first day" : days === 1 ? "One day old" : `${days} days old`);

function titleOf(day: number): string {
  if (day < 7) return "The first day";
  if (day < 30) return "After a week";
  if (day < 365) return "After a month";
  const years = Math.round(day / 365);
  return years === 1 ? "After a year" : `After ${years} years`;
}
