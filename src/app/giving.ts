import "../gift.css";
import { MOST_LINE, MOST_NAME, plain } from "../sim/hands";
import type { Hand } from "../sim/hands";
import { atHome } from "./atHome";
import { noteSent, sentHere } from "./comingBack";
import type { Game } from "./game";
import { whereCopiesAre } from "./jarMenu";
import { browserStore, keep, readKept } from "./kept";
import { nameOfJar } from "./names";

const FROM = "terrarium.from";
/** Some messengers cut a longer link than this. */
const SHORT = 2000;

/**
 * "Give this jar to somebody" in the Jar menu, under Show or give: a name, a line
 * if you like, and a link to send. A jar that somebody gave can be sent back to them.
 */
export function createGiving({ state, putDown, changed, whole }: Pick<Game, "state" | "putDown" | "changed" | "whole">): void {
  const button = document.createElement("button");
  button.type = "button";
  button.id = "give";
  button.title = "Make a link that opens this jar for somebody else, wrapped. Yours stays with you.";
  /** Who had it last, if that wasn't the player. */
  const theirs = (): Hand | undefined => {
    const last = state.hands.at(-1);
    return last && !sentHere(browserStore()).includes(last.mark) ? last : undefined;
  };
  const title = () => {
    const last = theirs();
    return last ? (last.name ? `Send it back to ${last.name}` : "Send it back") : state.hands.length > 0 ? "Send it once more" : "Give this jar to somebody";
  };
  button.textContent = title();
  document.querySelector("#show-choices")!.append(button);

  const dialog = document.createElement("dialog");
  dialog.id = "giving";
  dialog.setAttribute("aria-labelledby", "giving-title");
  dialog.innerHTML = `
    <h2 id="giving-title">Give this jar to somebody</h2>
    <p>They get a link. It opens the jar for them, wrapped, and it grows on as theirs. Yours stays with you.</p>
    <p id="giving-seen" hidden>They also see the names and lines it has collected so far.</p>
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
  let hands: readonly Hand[] = state.hands;
  /** The mark of this sending, if it becomes one. */
  let mark = 0;
  /** The jar has it from the moment the link leaves this page. */
  const sent = () => {
    state.hands = hands;
    noteSent(browserStore(), atHome(state));
    changed();
    button.textContent = title();
  };
  /** Asks again and again while somebody writes, but a jar takes only a few milliseconds to pack. */
  const wrap = async () => {
    const parts = await import("./gift").catch(() => undefined);
    if (!parts) {
      says.textContent = "This part of the game didn't load. Load the page again, and it works. Your jar is kept.";
      send.disabled = copy.disabled = true;
      return;
    }
    const { handsToSend, linkFor } = parts;
    const sends = atHome(state);
    hands = handsToSend(browserStore(), sends, { name: plain(from.value, MOST_NAME), words: plain(words.value, MOST_LINE) }, mark);
    link = linkFor({ state: { ...sends, hands }, name: plain(nameOfJar(state.seed), MOST_NAME), sent: Date.now() }, whole);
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
    mark = crypto.getRandomValues(new Uint32Array(1))[0]!;
    dialog.querySelector("h2")!.textContent = title();
    find("seen").hidden = !state.hands.some(({ name, words }) => name || words);
    dialog.showModal();
    void wrap();
  });
  send.addEventListener("click", async () => {
    if (!link) return;
    // Closing the window for sending is no error, and nobody can tell whether it was sent.
    sent();
    await navigator.share({ title: "A jar for you", url: link }).catch(() => undefined);
  });
  copy.addEventListener("click", async () => {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      sent();
      says.textContent = "Copied. Paste it into a message. Whoever opens it gets a jar of their own.";
    } catch {
      window.prompt("Copy this link", link);
      sent();
    }
  });
  file.addEventListener("click", () => {
    sent();
    document.querySelector<HTMLButtonElement>("#save-copy")!.click();
  });
  find("close").addEventListener("click", () => dialog.close());
}
