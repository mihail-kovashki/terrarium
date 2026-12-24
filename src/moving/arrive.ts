import { count, isWord, type Word } from "./words";

/** The addresses where the game was before, from `scripts/hosting.mjs`. Nobody else can put a jar here. */
const FROM = (import.meta.env.VITE_MOVED_FROM as string).split(" ").filter(Boolean);
const PATIENCE_MS = 45_000;

const find = <T extends HTMLElement>(name: string) => document.querySelector<T>(`#${name}`)!;
const open = find<HTMLAnchorElement>("open");
const old = window.opener as Window | null;

const show = (heading: string, line: string) => {
  find("title").textContent = heading;
  find("says").textContent = line;
};

if (!old || FROM.length === 0) location.replace("./");
else {
  document.querySelector("main")!.hidden = false;
  const say = (word: Word, to: string) => old.postMessage(word, to);
  const wait = window.setTimeout(() => show("Nothing has arrived yet", "Go back to the page that opened this one, and try once more from there."), PATIENCE_MS);
  let taken = false;
  window.addEventListener("message", ({ source, origin, data }) => {
    if (source !== old || !FROM.includes(origin) || !isWord(data) || data.terrarium !== "jars" || taken) return;
    taken = true;
    window.clearTimeout(wait);
    void (async () => {
      const { moveIn } = await import("./moveIn");
      const arrived = moveIn(window.localStorage, data.kept, Date.now(), () => crypto.getRandomValues(new Uint32Array(1))[0]!);
      if (!arrived) {
        say({ terrarium: "no room" }, origin);
        return show("There is not enough room", "The browser keeps too little for this address. Nothing was changed here, and your jars are still at the old one.");
      }
      say({ terrarium: "arrived", ...arrived }, origin);
      const brought = count(arrived);
      const was = arrived.known > 0 ? "Everything was here already." : "There was nothing to bring.";
      show(brought ? "Everything has arrived" : "Welcome back", `${brought ? `${brought} came along.` : was} This is the address to keep.`);
      if (data.gift.startsWith("#jar=")) open.href = `./${data.gift}`;
      open.hidden = false;
      open.focus();
    })().catch((error: unknown) => {
      // The other page still has everything, and says so once this one is closed.
      console.error(error);
      show("That didn't work", "Your jars are still at the old address. Close this page and try once more from there.");
    });
  });
  // The browser delivers it only if the page that opened this one is at that address.
  for (const address of FROM) say({ terrarium: "ready" }, address);
}
