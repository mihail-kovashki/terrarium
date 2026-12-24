import { download } from "../app/download";
import type { Bonsai } from "../sim/bonsai/keep";
import { dayOf, momentsOf, type Moment } from "../sim/bonsai/story";
import { pictureButton, type Pictures } from "./pictures";
import { deedWords } from "./words";

/** So many pictures at most, which is two rows in a saved one. */
const MOST = 12;
const SAVED = { gap: 24, label: 92, paper: "#f1eadc", ink: "#5d5b4f", pale: "#8b887a" };

interface Told {
  moment: Moment;
  title: string;
  day: string;
  canvas: HTMLCanvasElement;
  button: HTMLButtonElement;
}

/** The tree as it was each time the player worked on it, as a row of small pictures that can be saved as one. `look` shows another moment large, or today again. */
export function createStory(pictures: Pictures, look: () => void) {
  const panel = document.querySelector<HTMLElement>("#story")!;
  const row = document.querySelector<HTMLElement>("#moments")!;
  const save = document.querySelector<HTMLButtonElement>("#keep")!;
  const opener = document.querySelector<HTMLButtonElement>("#tell")!;
  let told: Told[] = [];
  let looksAt: Moment | undefined;

  const choose = (moment: Moment | undefined) => {
    looksAt = moment;
    for (const one of told) one.button.setAttribute("aria-pressed", String(one.moment === moment));
    look();
  };

  save.addEventListener("click", () => {
    const { gap, label, paper, ink, pale } = SAVED;
    const size = told[0]!.canvas.width;
    const across = told.length > MOST / 2 ? Math.ceil(told.length / 2) : told.length;
    const all = document.createElement("canvas");
    all.width = across * (size + gap) + gap;
    all.height = Math.ceil(told.length / across) * (size + label) + gap;
    const context = all.getContext("2d")!;
    context.fillStyle = paper;
    context.fillRect(0, 0, all.width, all.height);
    context.textAlign = "center";
    context.textBaseline = "middle";
    const write = (text: string, x: number, y: number, high: number, color: string) => {
      context.fillStyle = color;
      context.font = `${Math.round(high)}px ui-rounded, "SF Pro Rounded", system-ui, sans-serif`;
      context.fillText(text, x, y, size);
    };
    told.forEach(({ canvas, title, day }, i) => {
      const [x, y] = [gap + (i % across) * (size + gap), gap + Math.floor(i / across) * (size + label)];
      context.drawImage(canvas, x, y);
      write(title, x + size / 2, y + size + 30, size / 18, ink);
      write(day, x + size / 2, y + size + 62, size / 22, pale);
    });
    all.toBlob((blob) => blob && download("my-bonsai.png", blob));
  });

  return {
    get open() {
      return !panel.hidden;
    },
    /** The moment that is shown large, if it is not today. */
    get looksAt() {
      return looksAt;
    },
    /** Opens the row. The pictures come one after the other. */
    tell(bonsai: Bonsai) {
      const moments = momentsOf(bonsai, MOST);
      told = moments.map((moment, i) => {
        const today = i === moments.length - 1 && i > 0 && moments[i - 1]!.deeds === moment.deeds;
        const title = i === 0 ? "As it came" : today ? "Today" : deedWords(bonsai.deeds.slice(0, moment.deeds));
        const day = `Day ${dayOf(moment.age, bonsai.since)}`;
        const one = pictureButton(title, day, () => choose(today || looksAt === moment ? undefined : moment));
        one.button.setAttribute("aria-pressed", "false");
        return { ...one, moment, title, day };
      });
      row.replaceChildren(...told.map(({ button }) => button));
      save.disabled = true;
      panel.hidden = false;
      row.scrollLeft = 0;
      told[0]!.button.focus({ preventScroll: true });
      pictures.take(
        told.map(({ moment, canvas }) => ({ canvas, shows: { kind: bonsai.kind, seed: bonsai.seed, id: bonsai.id, deeds: bonsai.deeds.slice(0, moment.deeds), age: moment.age } })),
        () => (save.disabled = false),
      );
    },
    /** Shows today again. */
    leave: () => choose(undefined),
    close() {
      if (panel.hidden) return;
      panel.hidden = true;
      told = [];
      row.replaceChildren();
      pictures.stop();
      choose(undefined);
      opener.focus({ preventScroll: true });
    },
  };
}
