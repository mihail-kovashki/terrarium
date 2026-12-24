import type { Angle } from "./angles";

export type Ready = Angle;

/** Across, in pixels: 92 on a sharp screen. */
const WIDE = 184;
/** A quiet moment between two of them, in milliseconds, so that the picture on the screen goes on getting finer. */
const PAUSE = 90;

interface Options {
  choose(one: Ready): void;
  take(one: Ready, width: number): ImageData;
}

/** Small pictures of the jar beside the one being taken. Each leads to where it was taken from. */
export function createReady({ choose, take }: Options) {
  const list = document.createElement("div");
  list.id = "photo-ready";
  list.setAttribute("role", "group");
  list.setAttribute("aria-label", "Pictures to begin with");
  list.hidden = true;
  document.querySelector("#photo")!.before(list);
  let timer = 0;
  const press = (pressed?: Element) => {
    for (const button of list.children) button.setAttribute("aria-pressed", String(button === pressed));
  };

  return {
    lay(ones: readonly Ready[], filter: string): void {
      window.clearTimeout(timer);
      const buttons = ones.map((one) => {
        const button = document.createElement("button");
        button.type = "button";
        button.title = one.name;
        button.setAttribute("aria-label", one.name);
        const picture = document.createElement("canvas");
        picture.style.filter = filter;
        button.append(picture);
        button.addEventListener("click", () => {
          press(button);
          choose(one);
        });
        return { one, button, picture };
      });
      list.replaceChildren(...buttons.map(({ button }) => button));
      list.hidden = false;
      press(buttons[0]?.button);
      const next = () => {
        const waiting = buttons.shift();
        if (!waiting) return;
        const image = take(waiting.one, WIDE);
        Object.assign(waiting.picture, { width: image.width, height: image.height });
        waiting.picture.getContext("2d")!.putImageData(image, 0, 0);
        waiting.button.classList.add("there");
        timer = window.setTimeout(next, PAUSE);
      };
      timer = window.setTimeout(next, PAUSE);
    },
    /** The player has gone on to a view of their own. */
    leave: () => press(),
    clear(): void {
      window.clearTimeout(timer);
      list.hidden = true;
      list.replaceChildren();
    },
  };
}
