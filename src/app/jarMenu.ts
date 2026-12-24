import { landscapeOf, newJar } from "../landscape";
import { serialize } from "../sim/save";
import { atHome } from "./atHome";
import { jarsIn, pack, packAll, treesIn, unpackBeside, unpackBesideTree } from "./beside";
import { createChooser } from "./chooser";
import { keepMineToo, keptBack } from "./comingBack";
import { copySaved } from "./copyHint";
import { browserStore, keep, readKept } from "./kept";
import { nameOfJar } from "./names";
import { askToKeep, askToKeepQuietly } from "./keepStorage";
import type { OpenedJar, Received, Shelved, Swap } from "./storage";
import { download } from "./download";
import { receiveTrees, treeTexts } from "./trees";

/** All jars that a browser can hold don't come near this size, so a bigger file is not worth reading. */
const MAX_FILE_BYTES = 20_000_000;

const NOT_A_JAR = "That file isn't a jar, so nothing was changed.";
const NO_ROOM = "This browser has no room for these jars, so nothing was changed. They are still in the file.";
const NO_ROOM_FOR_TREES = "There was no room for the trees. They are still in the file.";
const REFUSALS: Record<Exclude<Swap, "opened">, string> = {
  "not a jar": NOT_A_JAR,
  newer: "That jar comes from a newer version of the game, so nothing was changed.",
  "not kept": "This browser couldn't keep the jar you have now, so nothing was changed.",
  gone: "That jar was just taken from the shelf in another window, so nothing was changed.",
};

/** The seed of a jar that is still to be planted as in its picture, once the page has opened it. */
const TO_PLANT = "terrarium.toPlant";
/** What is remembered only until this page is closed. */
const visit = () => window.sessionStorage;

/** Whether this jar was chosen to start planted. It says so once. */
export function startsPlanted(seed: number): boolean {
  const wanted = readKept(TO_PLANT, visit) === String(seed);
  if (wanted) keep(TO_PLANT, "", visit);
  return wanted;
}

/** The seed of a jar that was begun just now, beside those that were there before. */
const BEGUN = "terrarium.justBegun";

/** Whether the player has just begun this jar in the chooser. It says so once. */
export function justBegun(seed: number): boolean {
  const begun = readKept(BEGUN, visit) === String(seed);
  if (begun) keep(BEGUN, "", visit);
  return begun;
}

/** Saving the jar to a file, opening one, and going back to the jar before. */
export function createJarMenu(jar: OpenedJar, stopSaving: () => void, changeLandscape: (name: string) => void, offersTank: () => boolean, seeShelf: () => boolean, withArt: () => boolean, startsYoung: () => boolean) {
  const panel = document.querySelector<HTMLDetailsElement>(".jar")!;
  const saveButton = document.querySelector<HTMLButtonElement>("#save-copy")!;
  const saveAllButton = document.querySelector<HTMLButtonElement>("#save-all")!;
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

  const keptButton = document.querySelector<HTMLButtonElement>("#kept-back")!;
  keptButton.addEventListener("click", () => {
    const done = keepMineToo(browserStore(), Date.now());
    message.textContent = done ? "It is on your shelf now." : "This browser has no room for it on the shelf, so it stays here.";
    keptButton.hidden = done;
  });

  const SAVE_ALL = saveAllButton.textContent;
  const hasMore = () => jar.hasBefore() || treeTexts(Date.now()).length > 0;
  const showOthers = () => {
    backButton.hidden = !jar.hasBefore();
    saveAllButton.hidden = !hasMore();
    const trees = treeTexts(Date.now()).length > 0;
    saveAllButton.textContent = trees ? "Save all jars and trees" : SAVE_ALL;
  };

  const olderButton = document.querySelector<HTMLButtonElement>("#older")!;
  const olderChoices = document.querySelector<HTMLElement>("#older-choices")!;
  const showOlder = (open: boolean) => {
    olderChoices.hidden = !open;
    olderButton.setAttribute("aria-expanded", String(open));
  };
  olderButton.addEventListener("click", () => showOlder(!!olderChoices.hidden));
  document.querySelector("#older-open")!.addEventListener("click", () => {
    const copy = jar.older();
    if (copy) finish(jar.open(copy.text, atHome(jar.state), Date.now()));
  });
  document.querySelector("#older-save")!.addEventListener("click", () => {
    const copy = jar.older();
    if (!copy) return;
    download(copyName(new Date(copy.at), "terrarium-before-update"), new Blob([pack(copy.text, copy.seed)], { type: "application/json" }));
    showOlder(false);
  });

  const showButton = document.querySelector<HTMLButtonElement>("#show-or-give")!;
  const showChoices = document.querySelector<HTMLElement>("#show-choices")!;
  const showWays = (open: boolean) => {
    showChoices.hidden = !open;
    showButton.setAttribute("aria-expanded", String(open));
  };
  showButton.addEventListener("click", () => showWays(!!showChoices.hidden));
  panel.addEventListener("toggle", () => {
    // Where a picture is the only way, there is nothing to choose.
    const isOne = [...showChoices.children].filter((one) => !(one as HTMLElement).hidden).length < 2;
    showButton.hidden = isOne;
    showWays(isOne);
  });

  // The copies are in one of the two menus.
  const refreshCopies = () => {
    message.textContent = "";
    showOthers();
    keptButton.hidden = keptBack(browserStore(), Date.now())?.seed !== jar.state.seed;
    const copy = jar.older();
    olderButton.hidden = !copy;
    if (copy) olderButton.textContent = `Before the update of ${new Date(copy.at).toLocaleDateString("en-GB", { day: "numeric", month: "long" })}`;
    showOlder(false);
  };
  for (const menu of document.querySelectorAll(".jar, .time")) menu.addEventListener("toggle", refreshCopies);

  saveButton.addEventListener("click", () => {
    message.textContent = "";
    download(copyName(new Date(), nameOfJar(jar.state.seed) || landscapeOf(jar.state.landscape).label), new Blob([pack(serialize(atHome(jar.state)), jar.state.seed)], { type: "application/json" }));
    // With others on the shelf, this one alone is not all there is to lose.
    if (!hasMore()) copySaved(Date.now());
    askToKeep();
  });

  saveAllButton.addEventListener("click", () => {
    message.textContent = "";
    download(copyName(new Date(), "terrarium all jars"), new Blob([packAll(jar.all(atHome(jar.state)), treeTexts(Date.now()))], { type: "application/json" }));
    copySaved(Date.now());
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
    const several = jarsIn(text);
    if (several) {
      const received = jar.receive(several, atHome(jar.state), Date.now());
      if (received) several.forEach(unpackBeside);
      const inFile = treesIn(text);
      const trees = received && receiveTrees(inFile, newSeed);
      trees?.came.forEach(({ text, id }) => unpackBesideTree(text, id));
      message.textContent = received ? [sayReceived(received), inFile.length > 0 && (trees ? sayTrees(trees.came.length, trees.known) : NO_ROOM_FOR_TREES)].filter(Boolean).join(" ") : NO_ROOM;
      showOthers();
      return;
    }
    const swap = jar.open(text, atHome(jar.state), Date.now());
    if (swap === "opened") unpackBeside(text);
    finish(swap);
  });

  backButton.addEventListener("click", () => finish(jar.goBack(atHome(jar.state), Date.now())));

  const chooser = createChooser({
    shelf: () => jar.shelf(Date.now()),
    seeShelf,
    start(name, vessel, planted) {
      const seed = newSeed();
      const swap = jar.open(serialize(newJar(name, seed, Date.now(), vessel, withArt())), atHome(jar.state), Date.now());
      if (swap === "opened") keep(BEGUN, String(seed), visit);
      if (swap === "opened" && planted) keep(TO_PLANT, String(seed), visit);
      finish(swap);
    },
    take: (wanted) => finish(jar.takeFromShelf(wanted, atHome(jar.state), Date.now())),
    change: changeLandscape,
    current: () => jar.state.landscape,
    offersTank,
    startsYoung,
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
    take(wanted: Shelved): string | undefined {
      const swap = jar.takeFromShelf(wanted, atHome(jar.state), Date.now());
      finish(swap);
      return swap === "opened" ? undefined : REFUSALS[swap];
    },
    /** Shows the landscapes a new jar can start in. */
    choose: choose("new"),
    /** Tells the player when the jar is not being kept, and stops once it is again. */
    saved(kept: boolean) {
      const text = kept
        ? ""
        : `This browser isn't keeping your jar right now. To hold on to it, choose Save a copy in ${whereCopiesAre()}.`;
      if (unsaved.textContent !== text) unsaved.textContent = text;
    },
  };
}

/** For sentences that send the player there. */
export const whereCopiesAre = (): string => (document.body.classList.contains("benched") ? "Settings" : "the Jar menu");

export const newSeed = (): number => crypto.getRandomValues(new Uint32Array(1))[0]!;

/** What became of the jars in a file. */
export function sayReceived({ came, known, newer, broken }: Received): string {
  const jars = (count: number, one: string, more: string) => (count === 0 ? [] : [count === 1 ? `1 jar ${one}.` : `${count} jars ${more}.`]);
  const lines = [
    ...jars(came, "from the file is on your shelf now", "from the file are on your shelf now"),
    ...jars(known, "was here already", "were here already"),
    ...jars(newer, "comes from a newer version of the game and stayed in the file", "come from a newer version of the game and stayed in the file"),
    ...jars(broken, "couldn't be read", "couldn't be read"),
  ];
  return lines.join(" ") || "There is no jar in that file.";
}

/** The same for the trees that came with them. */
export function sayTrees(came: number, known: number): string {
  const trees = (count: number, one: string, more: string) => (count === 0 ? [] : [count === 1 ? `1 tree ${one}.` : `${count} trees ${more}.`]);
  return [...trees(came, "came with them", "came with them"), ...trees(known, "was here already", "were here already")].join(" ");
}

/** Named after the jar, in letters that every computer takes, and after the player's own day, not the day in Greenwich. */
export function copyName(date: Date, jar = ""): string {
  const name = jar.normalize("NFC").toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, "-").replace(/^-|-$/g, "") || "terrarium";
  const two = (value: number) => String(value).padStart(2, "0");
  return `${name}-${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}.json`;
}

