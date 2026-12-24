import type * as THREE from "three";
import type { ArrangeTool } from "./arrangeTool";

const TURN = Math.PI / 36;
const TIP = Math.PI / 60;
const LIFT = 0.02;
const GROW = 1.03;
/** Two millimetres. With Shift it is a centimetre, and with Alt half a millimetre. */
const NUDGE = 0.02;

/** Keys for whatever is chosen. The function returns whether the key was one of them. */
export function createArrangeKeys(tool: ArrangeTool, camera: THREE.Camera, exact: () => void) {
  const { edit } = tool;

  /** A direction on the screen as the nearest of the jar's own directions, so that nudging stays in line. */
  const straight = (right: number, near: number): [number, number] => {
    const quarter = Math.PI / 2;
    const around = Math.round(Math.atan2(camera.position.x, camera.position.z) / quarter) * quarter;
    const [cos, sin] = [Math.round(Math.cos(around)), Math.round(Math.sin(around))];
    return [right * cos + near * sin, near * cos - right * sin];
  };
  const arrows: Record<string, [right: number, near: number]> = {
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
  };

  return (event: KeyboardEvent): boolean => {
    const { key } = event;
    if (event.metaKey || event.ctrlKey) {
      if (key === "a") tool.chooseAll();
      else if (key === "d") tool.copy();
      else if (key === "c" && tool.chosen.length > 0) tool.keep();
      else if (key === "v") void tool.paste();
      else if (key === "x" && tool.chosen.length > 0) {
        tool.keep();
        tool.remove();
      }
      else return false;
      return true;
    }
    if (key === "e") {
      exact();
      return true;
    }
    if (key === "r" && tool.hasOthers) {
      void tool.nextInHand();
      return true;
    }
    const turns = { ",": -TURN, ".": TURN }[key] ?? 0;
    const grows = { "-": 1 / GROW, "=": GROW, "+": GROW }[key] ?? 1;
    if ((turns !== 0 || grows !== 1) && !(event.target instanceof HTMLInputElement) && tool.adjust(turns, grows)) return true;
    if (tool.chosen.length === 0) return false;
    tool.wake();
    // A key in the middle of a drag begins where the thing is now, and the drag ends there.
    if (tool.dragging) tool.settle();
    // A slider moves with the arrows itself.
    if (event.target instanceof HTMLInputElement) return false;
    const arrow = arrows[key];
    const size = event.shiftKey ? 5 : event.altKey ? 0.25 : 1;
    if (arrow) {
      const [x, z] = straight(...arrow);
      edit.brief(() => edit.move(x * NUDGE * size, z * NUDGE * size));
    } else if (key === "PageUp" || key === "PageDown") {
      edit.brief(() => edit.lift((key === "PageUp" ? LIFT : -LIFT) * size));
    } else if (turns !== 0) edit.brief(() => edit.turn(turns));
    else if (key === "<" || key === ">") edit.brief(() => edit.tip(...straight(key === ">" ? TIP : -TIP, 0)));
    else if (grows !== 1) edit.brief(() => edit.grow(grows));
    else if (key === "g") tool.group();
    else if (key === "r") void edit.another();
    else return false;
    return true;
  };
}
