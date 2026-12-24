import { askHow, asksFirst, looksNew, questionShown } from "./app/beginning";
import { fetched, showTrouble, started } from "./app/trouble";

// This file and what it imports are all that a first visit waits for, so nothing large may come in here.

// Somebody may also come with a link that says what there is to see.
const asks = window.location.hash.length <= 1 && asksFirst(window.location.search) && looksNew();
if (asks) void askHow();

void (asks ? questionShown() : Promise.resolve())
  .then(() => fetched(import("./load")))
  .then(({ load }) => load())
  .then(
    () => {
      started();
      document.querySelector("#coming")!.remove();
    },
    (error: unknown) => {
      console.error(error);
      document.querySelector<HTMLDialogElement>("#welcome")?.close();
      showTrouble();
    },
  );
