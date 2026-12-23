import { waterChange, type Change } from "../sim/history";
import type { JarState } from "../sim/state";
import { levelAt, partOf } from "../sim/water";

interface Options {
  state: JarState;
  /** How high the water stands now, or undefined when the jar is dry. */
  level(): number | undefined;
  /** Called as the water rises or falls. */
  change(): void;
  record(change: Change, label: string): void;
}

/** The slider for the water, beside the brushes, from none to just under the highest ground. */
export function createWaterControl({ state, level, change, record }: Options) {
  const slider = document.querySelector<HTMLInputElement>("#water")!;
  document.querySelector<HTMLElement>("#water-label")!.hidden = false;
  let before: { water: JarState["water"] } | undefined;

  /** Ends a drag where it is and records it as one step. */
  const settle = () => {
    if (!before) return;
    const { water } = before;
    before = undefined;
    if (state.water !== water) record(waterChange(water, state.water), "Set the water");
  };
  slider.addEventListener("input", () => {
    before ??= { water: state.water };
    state.water = levelAt(state.soil, Number(slider.value));
    change();
  });
  slider.addEventListener("change", settle);

  return {
    settle,
    refresh() {
      // While it is dragged, the slider stays under the pointer.
      if (!before) slider.value = String(partOf(state.soil, level()));
    },
  };
}
