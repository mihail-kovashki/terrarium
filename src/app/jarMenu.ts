import { newJar } from "../landscape";
import { serialize } from "../sim/save";
import { createChooser } from "./chooser";
import { askToKeep, askToKeepQuietly } from "./keepStorage";
import type { OpenedJar, Swap } from "./storage";

/** No jar comes near this size, so a bigger file is not worth reading. */
const MAX_FILE_BYTES = 5_000_000;

const NOT_A_JAR = "That file isn't a jar, so nothing was changed.";
const REFUSALS: Record<Exclude<Swap, "opened">, string> = {
  "not a jar": NOT_A_JAR,
  newer: "That jar comes from a newer version of the game, so nothing was changed.",
  "not kept": "This browser couldn't keep the jar you have now, so nothing was changed.",
};

/** Saving the jar to a file, opening one, and going back to the jar before. */
export function createJarMenu(jar: OpenedJar, stopSaving: () => void, changeLandscape: (name: string) => void, offersTank: () => boolean, seeShelf: () => boolean, withArt: () => boolean) {
  const panel = document.querySelector<HTMLDetailsElement>(".jar")!;
  const saveButton = document.querySelector<HTMLButtonElement>("#save-copy")!;
  const openButton = document.querySelector<HTMLButtonElement>("#open-copy")!;
  const backButton = document.querySelector<HTMLButtonElement>("#go-back")!;
  const file = document.querySelector<HTMLInputElement>("#copy-file")!;
  const message = document.querySelector<HTMLElement>("#jar-message")!;
  const unsaved = document.querySelector<HTMLElement>("#unsaved")!;

  const finish = (swap: Swap) => {
    if (swap !== "opened") {
      message.textContent = REFUSALS[swap];
      return;
    }
    // Nothing may be saved from here on, because this page still holds the old jar.
    stopSaving();
    window.location.reload();
  };

  panel.addEventListener("toggle", () => {
    message.textContent = "";
    backButton.hidden = !jar.hasBefore();
  });

  saveButton.addEventListener("click", () => {
    message.textContent = "";
    download(copyName(new Date()), serialize(jar.state));
    askToKeep();
  });

  openButton.addEventListener("click", () => {
    message.textContent = "";
    file.click();
  });
  file.addEventListener("change", async () => {
    const chosen = file.files?.[0];
    if (!chosen) return;
    let text = "";
    try {
      if (chosen.size <= MAX_FILE_BYTES) text = await chosen.text();
    } catch {
      message.textContent = "That file couldn't be read, so nothing was changed.";
      return;
    } finally {
      // Choosing the same file again should count as a change.
      file.value = "";
    }
    finish(jar.open(text, jar.state, Date.now()));
  });

  backButton.addEventListener("click", () => finish(jar.goBack(jar.state, Date.now())));

  const chooser = createChooser({
    shelf: () => jar.shelf(Date.now()),
    seeShelf,
    start: (name, vessel) => finish(jar.open(serialize(newJar(name, newSeed(), Date.now(), vessel, withArt())), jar.state, Date.now())),
    take: (at) => finish(jar.takeFromShelf(at, jar.state, Date.now())),
    change: changeLandscape,
    current: () => jar.state.landscape,
    offersTank,
  });
  const choose = (mode: "new" | "change") => () => {
    panel.open = false;
    chooser.open(mode);
  };
  document.querySelector("#new-jar")!.addEventListener("click", choose("new"));
  document.querySelector("#change-landscape")!.addEventListener("click", choose("change"));

  askToKeepQuietly();

  return {
    /** Opens one of the other jars. If that is not possible, it says why. */
    take(at: number): string | undefined {
      const swap = jar.takeFromShelf(at, jar.state, Date.now());
      finish(swap);
      return swap === "opened" ? undefined : REFUSALS[swap];
    },
    /** Shows the landscapes a new jar can start in. */
    choose: choose("new"),
    /** Tells the player when the jar is not being kept, and stops once it is again. */
    saved(kept: boolean) {
      const text = kept
        ? ""
        : "This browser isn't keeping your jar right now. To hold on to it, choose Save a copy in the Jar menu.";
      if (unsaved.textContent !== text) unsaved.textContent = text;
    },
  };
}

export const newSeed = (): number => crypto.getRandomValues(new Uint32Array(1))[0]!;

/** Named after the player's own day, not the day in Greenwich. */
export function copyName(date: Date): string {
  const two = (value: number) => String(value).padStart(2, "0");
  return `terrarium-${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}.json`;
}

function download(name: string, text: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  link.download = name;
  link.click();
  // Some browsers start reading only after the click has been dealt with.
  window.setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}
