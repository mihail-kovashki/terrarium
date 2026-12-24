import { catchUp, DAY_MS, grow } from "../sim/growth";
import type { JarState } from "../sim/state";

/** How often whoever writes down the age hears that it moved on. */
const TELL_S = 60;

/**
 * Keeps the jar growing with real time, and lets a tester hurry it along.
 * `aged` is called as soon as the time away has been added, and now and then after that.
 */
export function createTimeControl(state: JarState, hurried: () => void, aged: () => void) {
  const panel = document.querySelector<HTMLDetailsElement>(".time")!;
  const frames = document.querySelector<HTMLOutputElement>("#frames")!;
  // Only for measuring, so it is asked for in the address.
  frames.hidden = !new URLSearchParams(window.location.search).has("fps");
  const speeds = [...panel.querySelectorAll<HTMLButtonElement>("[data-speed]")];
  let speed = 1;
  let skipped = 0;
  let untold = TELL_S;
  let counted = { frames: 0, seconds: 0 };

  const setSpeed = (next: number) => {
    speed = next;
    for (const button of speeds) {
      button.setAttribute("aria-pressed", String(Number(button.dataset.speed) === speed));
    }
  };
  setSpeed(1);

  for (const button of speeds) {
    button.addEventListener("click", () => setSpeed(Number(button.dataset.speed)));
  }
  for (const button of panel.querySelectorAll<HTMLButtonElement>("[data-days]")) {
    button.addEventListener("click", () => {
      const days = Number(button.dataset.days);
      grow(state, days * DAY_MS);
      skipped += days;
      hurried();
    });
  }

  return {
    /** How many days have been skipped since the page was opened. */
    skipped: () => skipped,
    step(now: number, seconds: number) {
      // Real growth needs no saving, because it is worked out again from the time.
      catchUp(state, now);
      untold += seconds;
      if (untold >= TELL_S) {
        untold = 0;
        aged();
      }
      if (speed > 1) {
        grow(state, (speed - 1) * seconds * 1000);
        hurried();
      }

      counted.frames += 1;
      counted.seconds += seconds;
      if (counted.seconds >= 1) {
        if (panel.open && !frames.hidden) frames.value = `${Math.round(counted.frames / counted.seconds)} fps`;
        counted = { frames: 0, seconds: 0 };
      }
    },
  };
}
