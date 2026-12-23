import { landscapeOf, LANDSCAPE_GROUPS, LANDSCAPES } from "../landscape";
import { JAR } from "../sim/jar";
import type { Vessel } from "../sim/vessel";
import { VESSELS } from "../sim/vessels";
import type { Shelved } from "./storage";

interface Options {
  shelf(): Shelved[];
  /** Starts a new jar in this landscape. */
  start(name: string, vessel: Vessel): void;
  /** Opens a jar from the shelf. */
  take(at: number): void;
  /** Gives the present jar this landscape. */
  change(name: string): void;
  /** The landscape of the present jar. */
  current(): string;
  /** Whether there is more to choose from than a jar. */
  choosesVessel(): boolean;
}

const TEXT = {
  new: { title: "Start a new jar", note: "The jar you have now is kept, and keeps growing." },
  change: { title: "Change the landscape", note: "Only the ground's look and the light change. Nothing moves." },
};

/** Pictures of every landscape to choose from, and of the jars the player already has. */
export function createChooser({ shelf, start, take, change, current, choosesVessel }: Options) {
  const dialog = document.querySelector<HTMLDialogElement>("#chooser")!;
  const title = document.querySelector<HTMLElement>("#chooser-title")!;
  const note = document.querySelector<HTMLElement>("#chooser-note")!;
  const list = document.querySelector<HTMLElement>("#chooser-list")!;

  const vessels = document.querySelector<HTMLElement>("#chooser-vessels")!;
  let vessel: Vessel = JAR;
  const buttons = [...VESSELS.values()].map((one) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = one.label;
    button.addEventListener("click", () => pickVessel(one));
    vessels.append(button);
    return { one, button };
  });
  function pickVessel(next: Vessel) {
    vessel = next;
    for (const { one, button } of buttons) button.setAttribute("aria-pressed", String(one === vessel));
  }

  document.querySelector("#chooser-close")!.addEventListener("click", () => dialog.close());
  // A click beside it lands on the dialog itself.
  dialog.addEventListener("click", ({ target }) => {
    if (target === dialog) dialog.close();
  });
  // Shortcuts of the game shouldn't reach the jar behind it.
  dialog.addEventListener("keydown", (event) => event.stopPropagation());

  const section = (heading: string, cards: HTMLElement[]): HTMLElement => {
    const part = document.createElement("section");
    const name = document.createElement("h3");
    name.textContent = heading;
    const grid = document.createElement("div");
    grid.className = "cards";
    grid.append(...cards);
    part.append(name, grid);
    return part;
  };

  return {
    open(mode: "new" | "change") {
      title.textContent = TEXT[mode].title;
      note.textContent = TEXT[mode].note;
      vessels.hidden = mode !== "new" || !choosesVessel();
      pickVessel(JAR);
      const parts = LANDSCAPE_GROUPS.flatMap((group) => {
        const cards = [...LANDSCAPES]
          .filter(([, landscape]) => landscape.group === group)
          .map(([name, { label, feel }]) => {
            const card = createCard(name, label, feel, () => {
              dialog.close();
              if (mode === "new") start(name, vessel);
              else change(name);
            });
            if (mode === "change" && name === current()) card.setAttribute("aria-current", "true");
            return card;
          });
        return cards.length ? [section(group, cards)] : [];
      });
      const kept = mode === "new" ? shelf() : [];
      if (kept.length) {
        const cards = kept.map(({ at, state }) =>
          createCard(state.landscape, landscapeOf(state.landscape).label, describe(state.items.length, state.lastSeen), () => {
            dialog.close();
            take(at);
          }),
        );
        parts.unshift(section("Your other jars", cards));
      }
      list.replaceChildren(...parts);
      dialog.showModal();
      list.scrollTop = 0;
    },
  };
}

function createCard(landscape: string, label: string, detail: string, choose: () => void): HTMLButtonElement {
  const card = document.createElement("button");
  card.type = "button";
  card.className = "card";
  const picture = document.createElement("img");
  picture.src = `landscapes/${LANDSCAPES.has(landscape) ? landscape : "forest"}.webp`;
  picture.alt = "";
  picture.loading = "lazy";
  picture.width = picture.height = 300;
  const name = document.createElement("strong");
  name.textContent = label;
  const text = document.createElement("span");
  text.textContent = detail;
  card.append(picture, name, text);
  card.addEventListener("click", choose);
  return card;
}

/** Such as "12 things, from 3 December". */
export function describe(things: number, lastSeen: number): string {
  const day = new Date(lastSeen).toLocaleDateString("en-GB", { day: "numeric", month: "long" });
  return `${things === 0 ? "Still empty" : things === 1 ? "1 thing" : `${things} things`}, from ${day}`;
}
