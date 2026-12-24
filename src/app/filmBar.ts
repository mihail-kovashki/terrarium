import { share } from "./download";
import { canHearFilm, codeSound, hearFilm } from "./filmSound";
import type { Mix } from "./soundMix";
import { canFilm, FILMS, filmSize, makeFilm, type FilmName, type Moment } from "./film";

/** What a film needs from the jar. */
export interface Filmed {
  /** Whether a day or a year changes anything here. */
  shows(name: FilmName): boolean;
  /** What is heard at a moment. Left out where a place makes no sound. */
  heard?: ((moment: Moment) => Mix) | undefined;
  /** Whether the player has sound on. */
  audible(): boolean;
  /** Whether the film is heard now instead of the place. */
  aside(on: boolean): void;
  /** Shows the jar at a moment, `seconds` after the one before. Only the drawing changes. */
  show(moment: Moment, seconds: number): void;
  /** Shows it again as the player has it. */
  rest(): void;
}

interface Options {
  jar: Filmed;
  /** Width over height of the whole picture, with its border. */
  ratio(): number;
  /** Starts drawing at a size, from where the player looks now. Each call then gives the next picture. `turns` says whether the jar will be seen from all sides. */
  lens(width: number, height: number, turns: boolean): (turned: number) => HTMLCanvasElement;
  /** What the file is called. */
  title(): string;
  /** Back to taking pictures. */
  closed(): void;
}

/** Chooses a film, shows how far it is, and then the film itself. Loaded only when it is needed. */
export async function createFilmBar({ jar, ratio, lens, title, closed }: Options) {
  if (!(await canFilm())) return undefined;
  const heard = jar.heard && (await canHearFilm()) ? jar.heard : undefined;
  const find = <T extends HTMLElement>(id: string) => document.querySelector<T>(`#${id}`)!;
  const bar = find("film");
  const screen = find("film-screen");
  const message = find("film-message");
  const choices = [...bar.querySelectorAll<HTMLButtonElement>("[data-film]")];
  const [stop, save, send, another, done] = ["stop", "save", "send", "another", "done"].map((id) => find<HTMLButtonElement>(`film-${id}`)) as [
    HTMLButtonElement, HTMLButtonElement, HTMLButtonElement, HTMLButtonElement, HTMLButtonElement,
  ];
  const soundButton = find<HTMLButtonElement>("film-sound");
  /** Whether the next film is heard. Whoever has sound off gets a silent one, unless they ask. */
  let loud = false;
  let state: "closed" | "choosing" | "filming" | "ready" = "closed";
  let stopping = new AbortController();
  let file: File | undefined;
  let address = "";

  const show = (next: typeof state) => {
    const inside = bar.contains(document.activeElement);
    state = next;
    bar.hidden = next === "closed";
    screen.hidden = next !== "filming" && next !== "ready";
    for (const button of choices) button.hidden = next !== "choosing" || !jar.shows(button.dataset.film as FilmName);
    soundButton.hidden = !heard || next !== "choosing";
    soundButton.setAttribute("aria-pressed", String(loud));
    stop.hidden = next !== "filming";
    save.hidden = another.hidden = next !== "ready";
    send.hidden = next !== "ready" || !file || !navigator.canShare?.({ files: [file] });
    done.hidden = (done.previousElementSibling as HTMLElement).hidden = next === "filming";
    if (next !== "ready") {
      jar.aside(false);
      if (address) URL.revokeObjectURL(address);
      address = "";
      file = undefined;
    }
    if (screen.hidden) screen.replaceChildren();
    // The button that was pressed may be gone now.
    if (inside || next === "choosing") bar.querySelector<HTMLButtonElement>("button:not([hidden])")?.focus();
  };

  const film = async (name: FilmName) => {
    stopping = new AbortController();
    const { signal } = stopping;
    const { width, height } = filmSize(ratio());
    message.textContent = "Filming…";
    show("filming");
    try {
      const { seconds, at } = FILMS[name];
      const wanted = heard && loud;
      const sound = wanted
        ? await hearFilm(seconds, (part) => heard(at(part)), name !== "turn").then(codeSound).catch((error: unknown) => console.warn("The film stays silent.", error))
        : undefined;
      signal.throwIfAborted();
      const take = lens(width, height, name === "turn");
      const made = await makeFilm({
        name,
        width,
        height,
        signal,
        sound: sound || undefined,
        draw(moment) {
          jar.show(moment, 1 / 30);
          const picture = take(moment.turned ?? 0);
          if (!picture.isConnected) screen.replaceChildren(picture);
          return picture;
        },
        progress: (part) => void (message.textContent = `Filming, ${Math.floor(part * 100)}%`),
      });
      file = new File([made], `${title()}.mp4`, { type: "video/mp4" });
      address = URL.createObjectURL(file);
      const video = Object.assign(document.createElement("video"), { src: address, loop: true, muted: !sound, autoplay: true, playsInline: true });
      video.setAttribute("aria-label", "Your film");
      screen.replaceChildren(video);
      message.textContent = `${FILMS[name].seconds} seconds, ${(made.size / 1e6).toFixed(made.size < 1e7 ? 1 : 0)} MB`;
      if (wanted && !sound) message.textContent += ", without sound";
      jar.aside(!!sound);
      show("ready");
    } catch {
      message.textContent = signal.aborted ? "" : "This film couldn't be made";
      if (state === "filming") show("choosing");
    } finally {
      jar.rest();
    }
  };
  const keep = () => {
    if (!file) return;
    Object.assign(document.createElement("a"), { href: address, download: file.name }).click();
    message.textContent = "Saved to your downloads";
  };
  const close = () => {
    stopping.abort();
    message.textContent = "";
    show("closed");
    closed();
  };

  for (const button of choices) button.addEventListener("click", () => void film(button.dataset.film as FilmName));
  soundButton.addEventListener("click", () => {
    loud = !loud;
    soundButton.setAttribute("aria-pressed", String(loud));
  });
  stop.addEventListener("click", () => stopping.abort());
  save.addEventListener("click", keep);
  send.addEventListener("click", () => {
    void share(file!).then((went) => {
      if (went !== "open") message.textContent = "It couldn't be sent. Saving works";
    });
  });
  another.addEventListener("click", () => {
    message.textContent = "";
    show("choosing");
  });
  done.addEventListener("click", close);

  return {
    get open() {
      return state !== "closed";
    },
    /** Whether the jar is not to be drawn for the screen meanwhile. */
    get busy() {
      return state === "filming" || state === "ready";
    },
    choose() {
      loud = jar.audible();
      show("choosing");
    },
    close,
    escape() {
      if (state === "filming") stopping.abort();
      else close();
    },
  };
}

export type FilmBar = NonNullable<Awaited<ReturnType<typeof createFilmBar>>>;
