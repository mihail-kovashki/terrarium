import type { Game } from "../game";
import type { SketchBook } from "../sketch/book";
import type { Extra } from "./extra";

/** A button in photo mode that draws the jar as a page of a sketchbook. All the rest is loaded when it is pressed. */
export function createSketch(game: Game): Extra {
  const button = Object.assign(document.createElement("button"), { type: "button", textContent: "Sketch", title: "Draw this jar as a page of a naturalist's sketchbook" });
  document.querySelector("#photo-copy")!.before(button);
  const message = document.querySelector<HTMLElement>("#photo-message")!;
  let book: SketchBook | undefined;
  button.addEventListener("click", async () => {
    message.textContent = "Drawing…";
    try {
      book ??= (await import("../sketch/book")).createSketchBook(game);
    } catch {
      message.textContent = "The page couldn't be loaded. Check your connection";
      return;
    }
    message.textContent = "";
    book.show();
  });
  return {
    cover: {
      get open() {
        return book?.open ?? false;
      },
      key: (event) => book?.key(event) ?? false,
    },
  };
}
