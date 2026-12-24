import { browserStore, keep, readKept } from "../app/kept";
import { count, everything, isWord, MOVED_KEY, type Word } from "./words";

/** The new address. `npm run moving` puts it in. */
const TO = new URL(import.meta.env.VITE_MOVES_TO as string);
/** A page that has not said anything after this long never will. The first visit to it may take a while on a phone. */
const PATIENCE_MS = 45_000;
const LOOK_MS = 1000;

const find = <T extends HTMLElement>(name: string) => document.querySelector<T>(`#${name}`)!;
const [title, says, hint] = [find("title"), find("says"), find("hint")];
const [bring, file] = [find<HTMLButtonElement>("bring"), find<HTMLButtonElement>("file")];
const open = find<HTMLAnchorElement>("open");

/** A jar that somebody sent in a link to the old address goes along, too. */
const gift = location.hash.startsWith("#jar=") ? location.hash : "";
const place = TO.host + TO.pathname.replace(/\/$/, "");
open.href = new URL(gift, TO).href;
document.querySelector(".place")!.textContent = place;

let page: Window | null = null;
let watch = 0;

const show = (heading: string, line: string, { again = "", done = false } = {}) => {
  title.textContent = heading;
  says.textContent = line;
  open.hidden = !done;
  bring.disabled = !again;
  bring.hidden = !again && done;
  bring.classList.toggle("quiet", done);
  if (again) bring.textContent = again;
  // From the first failure on there is a way that needs nobody's answer.
  if (again && !done) file.hidden = hint.hidden = false;
  if (done) file.hidden = hint.hidden = true;
};
const failed = (line: string) => {
  window.clearInterval(watch);
  page = null;
  show("Your jars are still here", line, { again: "Try again" });
};
const say = (word: Word) => page?.postMessage(word, TO.origin);

bring.addEventListener("click", () => {
  window.clearInterval(watch);
  page = window.open(new URL("arriving.html", TO));
  if (!page) return failed("The browser didn't let the new page open. Allow it for this page, then try once more.");
  show("Your jars are on their way", `They are being brought to ${place}. Leave both pages open.`);
  const since = Date.now();
  watch = window.setInterval(() => {
    if (page?.closed) failed("The new page was closed before everything had arrived. Nothing is lost.");
    else if (Date.now() - since > PATIENCE_MS) failed("The new page didn't answer. Nothing is lost.");
  }, LOOK_MS);
});

window.addEventListener("message", ({ source, origin, data }) => {
  // Nobody but the page that was opened here, and only as long as it is at the new address.
  if (!page || source !== page || origin !== TO.origin || !isWord(data)) return;
  if (data.terrarium === "ready") say({ terrarium: "jars", kept: everything(window.localStorage), gift });
  else if (data.terrarium === "no room") failed("There is not enough room for them in the browser at the new address. Nothing was changed there.");
  else if (data.terrarium === "arrived") {
    window.clearInterval(watch);
    page = null;
    keep(MOVED_KEY, "yes");
    const brought = count(data);
    show("Everything has arrived", `${brought ? `${brought} moved to ${place}` : `Everything is at ${place}`}, and that is where to come from now on. You can close this page.`, { done: true });
  }
});

file.addEventListener("click", () => void import("./asFile").then(({ saveAll }) => saveAll()));

const store = browserStore() as Storage;
if (readKept(MOVED_KEY)) show("Terrarium has moved", `Your jars are at ${place} now.`, { again: "Bring them once more", done: true });
// Somebody who never had a jar here only needs the address.
else if (!store.length || Object.keys(everything(store)).length === 0) location.replace(open.href);
