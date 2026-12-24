import { askHow, asksFirst, looksNew, questionShown } from "./app/beginning";
import { fetched, showTrouble, started } from "./app/trouble";
import { fetchPicture, melt, standIn, standInOwn, waitFor } from "./app/waiting";

// This file and what it imports are all that a first visit waits for, so nothing large may come in here.

// Somebody may also come with a link that says what there is to see.
const welcomes = window.location.hash.length <= 1 && asksFirst(window.location.search);
const asks = welcomes && looksNew();
if (asks) {
  const answer = askHow();
  // The picture stays behind the question, so that nobody sees a bare jar after choosing a planted one.
  waitFor(answer, "person");
  void answer.then((way) => void (way === "planted" && standIn("planted")));
  // What the question itself shows comes first.
  void questionShown().then(() => {
    void standIn("empty");
    fetchPicture("planted");
  });
} else if (welcomes) standInOwn();

void (asks ? questionShown() : Promise.resolve())
  .then(() => fetched(import("./load")))
  .then(({ load }) => load())
  .then(
    () => {
      started();
      return melt();
    },
    (error: unknown) => {
      console.error(error);
      document.querySelector<HTMLDialogElement>("#welcome")?.close();
      document.querySelector("#coming")?.remove();
      showTrouble();
    },
  );
