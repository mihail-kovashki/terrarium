import type { Bonsai } from "../sim/bonsai/keep";
import { POT_NAMES, potOf, repotted, type PotName } from "../sim/bonsai/pots";
import { pictureButton, type Pictures } from "./pictures";
import { POTS } from "./words";

/** The pots, each with the player's own tree in it. Choosing one puts the tree there at once, and nothing is settled by it: another choice takes its place. */
export function createPots(pictures: Pictures, choose: (pot: PotName) => void) {
  const panel = document.querySelector<HTMLElement>("#pots")!;
  const row = document.querySelector<HTMLElement>("#kinds-of-pots")!;
  const opener = document.querySelector<HTMLButtonElement>("#pot")!;
  let buttons: HTMLButtonElement[] = [];
  const press = (pot: PotName) => buttons.forEach((button, i) => button.setAttribute("aria-pressed", String(POT_NAMES[i] === pot)));

  return {
    get open() {
      return !panel.hidden;
    },
    show(bonsai: Bonsai) {
      const made = POT_NAMES.map((name) => {
        const { label, more } = POTS[name];
        const { button, canvas } = pictureButton(label, name === potOf(bonsai.deeds) ? "Stays, with fresh soil" : more, () => {
          choose(name);
          press(name);
        });
        const { kind, seed, id, age } = bonsai;
        // As it would be right after, or as it is.
        const deeds = name === potOf(bonsai.deeds) ? bonsai.deeds : repotted(bonsai.deeds, name, Math.round(age));
        return { button, picture: { canvas, shows: { kind, seed, id, age: Math.ceil(age), deeds } } };
      });
      buttons = made.map(({ button }) => button);
      press(potOf(bonsai.deeds));
      row.replaceChildren(...buttons);
      panel.hidden = false;
      row.scrollLeft = 0;
      buttons[0]!.focus({ preventScroll: true });
      pictures.take(made.map(({ picture }) => picture));
    },
    close() {
      if (panel.hidden) return;
      panel.hidden = true;
      buttons = [];
      row.replaceChildren();
      pictures.stop();
      opener.focus({ preventScroll: true });
    },
  };
}
