import { Vector3 } from "three";
import "./sketch.css";
import type { Cover } from "../covers";
import { download, share, sharesPictures } from "../download";
import type { Game } from "../game";
import { drawPage } from "./page";
import { tellOf } from "./told";

export interface SketchBook extends Cover {
  show(): void;
}

/** The page as it is drawn, with a way to keep it. */
export function createSketchBook({ renderer, state, camera, dress }: Game): SketchBook {
  const cover = Object.assign(document.createElement("section"), { id: "sketch", hidden: true });
  cover.setAttribute("aria-label", "A page from a sketchbook");
  cover.innerHTML = `
    <button id="sketch-close" type="button" aria-label="Close" title="Back to the picture (Esc)">×</button>
    <div id="sketch-sheet"><p id="sketch-message" role="status"></p></div>
    <div id="sketch-bar"><button id="sketch-save" type="button" title="Save the page (Enter)">Save</button><button id="sketch-send" type="button">Send</button></div>`;
  document.body.append(cover);
  const find = <E extends HTMLElement>(id: string) => cover.querySelector<E>(`#sketch-${id}`)!;
  const [sheet, message, save, send, close] = [find("sheet"), find("message"), find<HTMLButtonElement>("save"), find<HTMLButtonElement>("send"), find("close")];

  let open = false;
  /** Counts up each time it opens or closes, so that work for an earlier time stops. */
  let visit = 0;
  let page: File | undefined;

  const hide = () => {
    open = false;
    visit += 1;
    cover.hidden = true;
    const drawn = sheet.querySelector("img");
    if (drawn) URL.revokeObjectURL(drawn.src);
    drawn?.remove();
    page = undefined;
    dress();
    // Photo mode begins its picture again, because another jar was drawn with the same graphics card.
    document.querySelector("#photo-blur")!.dispatchEvent(new Event("input"));
    // The button that opened it is folded away again.
    document.querySelector<HTMLElement>("#photo-more")!.focus();
  };

  const draw = async () => {
    const mine = visit;
    const wanted = () => open && mine === visit;
    // The empty sheet is seen before the graphics card is busy.
    await new Promise((done) => window.setTimeout(done, 60));
    const told = await tellOf(state, new Date(), wanted);
    if (!wanted()) return;
    // Drawn from the side the player has just chosen.
    const { x, z } = new Vector3(0, 0, 1).applyQuaternion(camera.quaternion);
    const canvas = await drawPage(renderer, state, Math.atan2(x, z), told, wanted);
    const blob = canvas && (await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.93)));
    if (!wanted()) return;
    if (!blob) throw new Error("no page");
    page = new File([blob], `${told.title.replace(/[^\p{L}\p{N} -]/gu, "").trim() || "terrarium"} - sketch.jpg`, { type: blob.type });
    const drawn = Object.assign(new Image(), { src: URL.createObjectURL(blob), alt: `${told.title}, drawn with pencil and watercolor. ${told.line}` });
    message.textContent = "";
    sheet.append(drawn);
    const phone = sharesPictures(page);
    save.textContent = phone ? "Save or send" : "Save";
    save.hidden = false;
    send.hidden = phone || !(navigator.canShare?.({ files: [page] }) ?? false);
  };

  const show = () => {
    if (open) return;
    open = true;
    visit += 1;
    cover.hidden = false;
    save.hidden = send.hidden = true;
    message.textContent = "Drawing…";
    close.focus();
    draw().catch(() => {
      if (open) message.textContent = "This page couldn't be drawn";
    });
  };

  const pass = async () => {
    if (page) await share(page);
  };
  const keep = () => {
    if (!page) return;
    if (sharesPictures(page)) void pass();
    else download(page.name, page);
  };
  save.addEventListener("click", keep);
  send.addEventListener("click", () => void pass());
  close.addEventListener("click", hide);

  return {
    get open() {
      return open;
    },
    show,
    key(event): boolean {
      if (!open) return false;
      if (event.key === "Escape") hide();
      // On a button, Enter presses that.
      else if (event.key === "Enter" && !(event.target instanceof HTMLButtonElement)) keep();
      return true;
    },
  };
}
