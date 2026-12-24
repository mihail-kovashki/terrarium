import "../gift.css";
import { MOST_LINE, MOST_NAME, type Gift } from "../sim/parcel";
import type { Extra } from "./extras/extra";
import type { Game } from "./game";
import { keep, readKept } from "./kept";
import { whereCopiesAre } from "./jarMenu";
import { nameOfJar } from "./names";

const FROM = "terrarium.from";
/** Some messengers cut a longer link than this. */
const SHORT = 2000;

/** "Give this jar to somebody" in the Jar menu, under Show or give: a name, a line if you like, and a link to send. */
export function createGiving({ state, putDown, whole }: Game): Extra {
  const button = document.createElement("button");
  button.type = "button";
  button.id = "give";
  button.title = "Make a link that opens this jar for somebody else, wrapped. Yours stays with you.";
  button.textContent = "Give this jar to somebody";
  document.querySelector("#show-choices")!.append(button);

  const dialog = document.createElement("dialog");
  dialog.id = "giving";
  dialog.setAttribute("aria-labelledby", "giving-title");
  dialog.innerHTML = `
    <h2 id="giving-title">Give this jar to somebody</h2>
    <p>They get a link. It opens the jar for them, wrapped, and it grows on as theirs. Yours stays with you.</p>
    <label>From <input id="giving-from" type="text" autocomplete="off" placeholder="Your name, if you like" /></label>
    <label>A line for them <textarea id="giving-words" rows="2" placeholder="If you like"></textarea></label>
    <p id="giving-says" role="status"></p>
    <div><button id="giving-send" type="button">Send it</button> <button id="giving-copy" type="button">Copy the link</button> <button id="giving-file" type="button" hidden>Save it as a file</button></div>
    <button id="giving-close" class="leave" type="button" aria-label="Close" title="Close (Esc)"><svg viewBox="0 0 20 20"><path d="M5 5l10 10M15 5L5 15" /></svg></button>`;
  document.body.append(dialog);
  const find = <E extends HTMLElement>(id: string) => dialog.querySelector<E>(`#giving-${id}`)!;
  const [from, words, says] = [find<HTMLInputElement>("from"), find<HTMLTextAreaElement>("words"), find("says")];
  const [send, copy, file] = [find<HTMLButtonElement>("send"), find<HTMLButtonElement>("copy"), find<HTMLButtonElement>("file")];
  from.maxLength = MOST_NAME;
  words.maxLength = MOST_LINE;
  send.hidden = typeof navigator.share !== "function";

  let link: string | undefined;
  /** Asks again and again while somebody writes, but a jar takes only a few milliseconds to pack. */
  const wrap = async () => {
    const parts = await import("./gift").catch(() => undefined);
    if (!parts) {
      says.textContent = "This part of the game didn't load. Load the page again, and it works. Your jar is kept.";
      send.disabled = copy.disabled = true;
      return;
    }
    const { linkFor } = parts;
    const gift: Gift = { state, name: nameOfJar(state.seed), from: from.value.trim(), words: words.value.trim().replace(/\s+/g, " ") };
    link = linkFor(gift, whole);
    send.disabled = copy.disabled = link === undefined;
    file.hidden = link !== undefined && link.length <= SHORT;
    says.textContent =
      link === undefined
        ? `This jar is too full for a link. Save it as a file and send that. They open it with Open a copy in ${whereCopiesAre()}.`
        : link.length > SHORT
          ? "It's a full jar, so the link is long, and some messengers cut long links. If it doesn't arrive, send it as a file."
          : "";
  };
  for (const input of [from, words]) input.addEventListener("input", () => void wrap());
  from.addEventListener("change", () => keep(FROM, from.value.trim()));

  button.addEventListener("click", () => {
    putDown();
    button.closest("details")!.open = false;
    // Until there is a link, there is nothing to send or to copy, and a click would do nothing.
    send.disabled = copy.disabled = link === undefined;
    from.value = readKept(FROM) ?? "";
    says.textContent = "";
    dialog.showModal();
    void wrap();
  });
  send.addEventListener("click", async () => {
    if (!link) return;
    // Closing the window for sending is no error.
    await navigator.share({ title: "A jar for you", url: link }).catch(() => undefined);
  });
  copy.addEventListener("click", async () => {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      says.textContent = "Copied. Paste it into a message. Whoever opens it gets a jar of their own.";
    } catch {
      window.prompt("Copy this link", link);
    }
  });
  file.addEventListener("click", () => document.querySelector<HTMLButtonElement>("#save-copy")!.click());
  find("close").addEventListener("click", () => dialog.close());
  return {};
}
