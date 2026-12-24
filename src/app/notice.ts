import type * as THREE from "three";
import type { OrbitCamera } from "../render/camera";
import { isGiving } from "./quiet";

/** Something in the jar to be led to. */
export interface Sight {
  /** Where it is now, or undefined once it is gone. */
  at(): THREE.Vector3 | undefined;
  /** From where it is seen best, if that matters. */
  from?(at: THREE.Vector3, distance: number): { azimuth?: number | undefined; polar?: number };
  /** How near to go. */
  distance?: number;
  /** Points it out while it is being looked at, for something that is easily overlooked. */
  mark?(on: boolean): void;
}

/** The words go away by themselves after this long. */
const READ_MS = 25_000;
const CLOSE = 2;
/** How often it looks whether a gift still has the moment. */
const LOOK_MS = 500;

/** One quiet line about what is new in the jar, which leads to it when asked. The whole game has only this one. */
export function createNotice(orbit: OrbitCamera) {
  const words = document.querySelector<HTMLElement>("#noticed")!;
  const text = document.querySelector<HTMLElement>("#noticed-text")!;
  const look = document.querySelector<HTMLButtonElement>("#noticed-show")!;
  let sights: readonly Sight[] = [];
  let next = 0;
  let timer = 0;

  /** The one that is pointed out just now. */
  let marked: Sight | undefined;
  const mark = (sight?: Sight) => {
    marked?.mark?.(false);
    marked = sight;
    sight?.mark?.(true);
  };
  const hide = () => {
    mark();
    words.hidden = true;
  };
  const linger = () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(hide, READ_MS);
  };
  look.addEventListener("click", () => {
    if (next === sights.length) {
      orbit.travel(orbit.home());
      return hide();
    }
    const sight = sights[next++];
    const at = sight?.at();
    if (!at) return hide();
    mark(sight);
    const { distance = CLOSE } = sight!;
    const { azimuth, polar = 1.12 } = sight!.from?.(at, distance) ?? {};
    orbit.visit({ at: { x: at.x, y: at.y + 0.08, z: at.z }, distance, polar, ...(azimuth === undefined ? {} : { azimuth }) });
    look.textContent = next < sights.length ? "Show the next" : "Go back";
    linger();
  });
  document.querySelector("#noticed-close")!.addEventListener("click", hide);
  // Whoever has begun to do something else has read it.
  for (const bar of document.querySelectorAll(".bar, .jar, .time")) bar.addEventListener("pointerdown", hide);

  /** What was said while a gift had the moment. Only the last of it is still worth saying afterwards. */
  let waiting: { line: string; to: readonly Sight[] } | undefined;
  const speak = (line: string, to: readonly Sight[]) => {
    mark();
    sights = to;
    next = 0;
    text.textContent = line;
    look.textContent = "Show me";
    look.hidden = to.length === 0;
    words.hidden = false;
    linger();
  };
  const wait = () => {
    if (!waiting) return;
    if (isGiving()) return void window.setTimeout(wait, LOOK_MS);
    const { line, to } = waiting;
    waiting = undefined;
    speak(line, to);
  };

  return {
    /** Whether it is saying something, or is about to. */
    get busy(): boolean {
      return !words.hidden || waiting !== undefined || isGiving();
    },
    /** Leads to the first thing the line speaks of, as if "Show me" was pressed. */
    lead: () => look.click(),
    /** Returns what takes the line back once it is no longer true. */
    say(line: string, to: readonly Sight[]): () => void {
      if (isGiving()) {
        const already = waiting !== undefined;
        waiting = { line, to };
        if (!already) window.setTimeout(wait, LOOK_MS);
      } else speak(line, to);
      return () => {
        if (waiting?.to === to) waiting = undefined;
        else if (sights === to) hide();
      };
    },
  };
}
export type Notice = ReturnType<typeof createNotice>;
