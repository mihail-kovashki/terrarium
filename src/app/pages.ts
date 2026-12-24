import { landscapeOf } from "../landscape";
import { askCalm } from "../render/calm";
import { loadGlass } from "../render/glass";
import { createPortraits } from "../render/portrait";
import { loadModels } from "../render/shape";
import { DAY_MS } from "../sim/growth";
import { jarOn, MOST_WORDS } from "../sim/pages";
import type { Hand } from "../sim/hands";
import type { JarState } from "../sim/state";
import type { Cover } from "./covers";
import type { Game } from "./game";
import { nameOfJar } from "./names";

/** Pixels to a unit. They are shown larger than on the shelf. */
const SCALE = 300;
/** A quiet moment between two pictures, in milliseconds, so that writing and turning pages stay quick. */
const PAUSE = 60;

interface Leaf {
  title: string;
  note: string;
  jar: JarState;
  read(): string;
  write(words: string): void;
  picture: HTMLImageElement;
  small: HTMLImageElement;
  tab: HTMLButtonElement;
}

/**
 * What is behind the label of a jar: how it looked after a day, a week, a month
 * and each year, how it looks today, and a few words for each. It opens only
 * when asked, and says nothing about pages that are missing or still to come.
 */
export function createPages({ renderer, state, putDown, dress, changed }: Game): Cover {
  const page = document.querySelector<HTMLElement>("#pages")!;
  const find = <E extends HTMLElement>(id: string) => page.querySelector<E>(`#pages-${id}`)!;
  const [stage, title, name, note] = [find("stage"), find("title"), find("name"), find("note")];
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

  const createLeaf = (rest: Pick<Leaf, "title" | "note" | "jar" | "read" | "write">): Leaf => {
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
    leaves.forEach(({ picture, tab }, i) => {
      picture.classList.toggle("shown", i === at);
      if (i === at) tab.setAttribute("aria-current", "true");
      else tab.removeAttribute("aria-current");
    });
    leaf.tab.scrollIntoView({ block: "nearest", inline: "nearest", behavior: calm.matches ? "auto" : "smooth" });
    const { backdrop } = landscapeOf(leaf.jar.landscape);
    const { top, bottom } = typeof backdrop === "string" ? { top: backdrop, bottom: backdrop } : backdrop;
    page.style.setProperty("--top", top);
    page.style.setProperty("--bottom", bottom);
  };

  /** The page on view is drawn first, and then the others from the latest back. */
  const draw = async () => {
    const mine = visit;
    const portraits = createPortraits(renderer);
    const still = () => open && mine === visit;
    let tallest = 0;
    const waiting = leaves.toReversed();
    while (waiting.length > 0) {
      const next = Math.max(waiting.indexOf(leaves[chosen]!), 0);
      const [leaf] = waiting.splice(next, 1) as [Leaf];
      try {
        await Promise.all([loadModels(leaf.jar.items.flatMap(({ model }) => model ?? [])), loadGlass(leaf.jar.soil.vessel)]);
        await new Promise((done) => window.setTimeout(done, PAUSE));
        if (!still()) break;
        const drawn = await portraits.draw(leaf.jar, still, SCALE);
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
    name.textContent = nameOfJar(state.seed) || landscapeOf(state.landscape).label;
    const known = state.pages.length;
    leaves = state.pages.map((kept) =>
      createLeaf({
        title: titleOf(kept.day),
        note: kept.guessed ? "Drawn from what still stands here" : oldAt(kept.day),
        jar: jarOn(kept, state),
        read: () => kept.words,
        write: (text) => void (kept.words = text),
      }),
    );
    leaves.push(
      createLeaf({
        title: "Today",
        note: oldAt(Math.floor(state.age / DAY_MS)),
        jar: state,
        // The jar may reach its next page while this is open, and takes the words along.
        read: () => state.pages[known]?.words ?? state.words,
        write(text) {
          const reached = state.pages[known];
          if (reached) reached.words = text;
          else state.words = text;
        },
      }),
    );
    stage.replaceChildren(...leaves.map(({ picture }) => picture));
    strip.replaceChildren(...leaves.map(({ tab }) => tab));
    // One picture needs no row to choose from.
    strip.hidden = leaves.length < 2;
    choose(leaves.length - 1);
    find("close").focus();
    void draw();
  };

  button.addEventListener("click", () => {
    button.closest("details")!.open = false;
    show(true);
  });
  find("close").addEventListener("click", () => show(false));
  words.addEventListener("input", () => {
    leaves[chosen]?.write(words.value);
    changed();
  });
  words.addEventListener("keydown", (event) => {
    // It is a label, so one paragraph is enough, and Enter means done.
    if (event.key === "Enter" && !event.isComposing) event.preventDefault();
    if ((event.key === "Enter" && !event.isComposing) || event.key === "Escape") words.blur();
    event.stopPropagation();
  });

  return {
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

const oldAt = (days: number): string => (days === 0 ? "Its first day" : days === 1 ? "One day old" : `${days} days old`);

function titleOf(day: number): string {
  if (day < 7) return "The first day";
  if (day < 30) return "After a week";
  if (day < 365) return "After a month";
  const years = Math.round(day / 365);
  return years === 1 ? "After a year" : `After ${years} years`;
}
