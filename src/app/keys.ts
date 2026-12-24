import type { OrbitCamera } from "../render/camera";
import type { ArrangeTool } from "./arrangeTool";
import type { createGroundBar } from "./groundBar";
import type { GroundTools } from "./groundTools";
import type { createMister } from "./mister";
import type { SoilTool } from "./soilTool";

/** Returns whether the key was for this one. */
type TakesKey = (event: KeyboardEvent) => boolean;

interface Options {
  canvas: HTMLCanvasElement;
  orbit: OrbitCamera;
  arrange: ArrangeTool;
  arrangeKey: TakesKey;
  soil: SoilTool;
  soilBar: ReturnType<typeof createGroundBar>;
  ground: GroundTools;
  mister?: ReturnType<typeof createMister> | undefined;
  /** What fills the whole page, and then has the keys to itself. Each of them may also open with a key. */
  above: readonly { readonly open: boolean; key: TakesKey }[];
  viewKey: TakesKey;
  announce(text: string): void;
  undo(steps: 1 | -1): void;
  /** Closes the lists that are open. */
  close(): void;
  settle(): void;
  /** The keys that only press a button. */
  others: Record<string, () => void>;
}

const ARROWS: Record<string, [right: number, down: number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

/** Everything that can be done from the keyboard, in the order in which it is asked. */
export function createKeys(options: Options): void {
  const { canvas, orbit, arrange, arrangeKey, soil, soilBar, ground, mister, above, viewKey, announce, undo, close, settle, others } = options;

  /** Keys for the jar itself: to look around, to move the brush, and to go from thing to thing. */
  const lookKey: TakesKey = (event) => {
    if (event.metaKey || event.ctrlKey || event.target instanceof HTMLInputElement) return false;
    const arrow = ARROWS[event.key];
    // On a button, Space presses that button.
    const onJar = event.target === canvas || event.target === document.body;
    if (mister?.active && event.key === " " && onJar) {
      mister.puff();
      return true;
    }
    if (soil.active) {
      if (event.key === " " && onJar) {
        soil.pressCursor();
        return true;
      }
      if (!arrow) return false;
      const { azimuth } = orbit.view();
      const [right, near] = [arrow[0] * 0.06, arrow[1] * 0.06];
      soil.moveCursor(right * Math.cos(azimuth) + near * Math.sin(azimuth), near * Math.cos(azimuth) - right * Math.sin(azimuth));
      return true;
    }
    if (event.key === "n" || event.key === "N") {
      announce(arrange.step(event.key === "n" ? 1 : -1) ?? "The jar is empty");
      return true;
    }
    if (arrange.chosen.length > 0) return false;
    if (arrow) orbit.nudge(arrow[0] * 0.12, arrow[1] * 0.08, 1);
    else if (event.key === "-" || event.key === "=" || event.key === "+") orbit.nudge(0, 0, event.key === "-" ? 1.1 : 1 / 1.1);
    else return false;
    return true;
  };

  window.addEventListener("keyup", (event) => {
    if (event.key === " " && soil.active) soil.settle();
  });
  window.addEventListener("keydown", (event) => {
    // Typing a number should do nothing else.
    if (event.target instanceof HTMLInputElement && event.target.type === "number") {
      if (event.key === "Escape") event.target.blur();
      return;
    }
    if (event.defaultPrevented) return;
    const held = event.metaKey || event.ctrlKey;
    const cover = above.find(({ open }) => open);
    // Nothing may happen to a jar that cannot be seen, and a dialog closes by itself.
    if (cover || document.querySelector("dialog[open]")) return void (!held && cover?.key(event));
    if (!held && above.some(({ key }) => key(event))) return;
    if (lookKey(event) || (!ground.held && arrangeKey(event))) {
      event.preventDefault();
    } else if (event.metaKey || event.ctrlKey) {
      if (event.key.toLowerCase() !== "z") return;
      event.preventDefault();
      undo(event.shiftKey ? 1 : -1);
    } else if (event.key === "Escape") {
      close();
      // Something half done with the spoon or the rake was not meant.
      soil.dropInHand();
      ground.shape(false);
    } else if (soil.active && soilBar.key(event)) return;
    else if (viewKey(event)) return;
    else if (event.key === "Delete" || event.key === "Backspace") {
      settle();
      arrange.remove();
    } else if (Object.hasOwn(others, event.key)) others[event.key]!();
  });
}
