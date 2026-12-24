import { isWaiting, tookTurn } from "./doors";

/** Once both jars stand there, this is time to see which is which. */
const STAY_MS = 4500;
/** On a slow computer their outlines have to be enough after this long. */
const DRAWS_MS = 12_000;
const LOOK_MS = 200;

interface Options {
  shelf: { see(): boolean; close(): void; readonly open: boolean };
  calm(): boolean;
}

/**
 * When a second jar is begun, the shelf shows itself: the first jar stands
 * there, and the new one is set down beside it. Then it goes back into the
 * label of the jar, where it can be found again. Whoever does anything
 * meanwhile stays there for as long as they like.
 */
export function showFirstShelf({ shelf, calm }: Options): void {
  if (!isWaiting("shelf") || !shelf.see()) return;
  tookTurn();
  const page = document.querySelector<HTMLElement>("#shelf")!;
  page.classList.add("by-itself");
  let timer = 0;
  const events = ["pointerdown", "keydown", "wheel"] as const;
  const end = () => {
    window.clearTimeout(timer);
    page.classList.remove("by-itself");
    for (const type of events) window.removeEventListener(type, end, true);
  };
  const leave = () => {
    end();
    // Browsers that can't let one page turn into the next just show the jar.
    if (calm() || !("startViewTransition" in document)) return shelf.close();
    page.classList.add("leaving");
    const gone = document.startViewTransition(() => shelf.close());
    void gone.finished.finally(() => page.classList.remove("leaving"));
  };
  const began = performance.now();
  const wait = () => {
    if (!shelf.open) return end();
    const drawn = [...page.querySelectorAll(".shelved > [aria-label]")].every((jar) => jar.querySelector(".there"));
    timer = drawn || performance.now() - began > DRAWS_MS ? window.setTimeout(leave, STAY_MS) : window.setTimeout(wait, LOOK_MS);
  };
  for (const type of events) window.addEventListener(type, end, { capture: true, passive: true });
  wait();
}
