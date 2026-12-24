import { landscapeOf } from "../../landscape";
import { seasonFelt } from "../../render/seasons";
import { DAY_MS } from "../../sim/growth";
import type { JarState } from "../../sim/state";
import { storyOf } from "../../sim/story";
import { ageOf } from "../age";
import { nameOfJar } from "../names";
import { sayPlanted, sentence, whatDid } from "../tidingWords";
import { chooseModels, labelOf, type Told } from "./models";

/** Milliseconds of work before the page gets a turn. */
const WORK = 8;

/**
 * What is written on a page: the jar's name, its age, and one line that is
 * true. The best is what one of its plants did last, then the day on which it
 * was planted, and on that day itself what it begins with.
 */
export async function tellOf(state: JarState, now: Date, wanted: () => boolean): Promise<Told> {
  const date = `${now.getDate()} ${now.toLocaleDateString("en", { month: "long", year: "numeric" })}`;
  const told = { title: nameOfJar(state.seed) || landscapeOf(state.landscape).label, note: `${ageOf(state)}, ${date}` };
  const work = storyOf(state, seasonFelt(landscapeOf(state.landscape), "summer"));
  let started = performance.now();
  for (let turn = work.next(); wanted(); turn = work.next()) {
    if (turn.done) {
      const last = turn.value.findLast(({ tiding }) => tiding);
      if (last) return { ...told, line: `Day ${Math.max(Math.round(last.day), 1)}. ${sentence(whatDid(last.tiding!, last.jar.items))}` };
      break;
    }
    if (performance.now() - started < WORK) continue;
    await new Promise((next) => setTimeout(next));
    started = performance.now();
  }
  if (state.age >= DAY_MS && state.pages[0]?.guessed !== true) return { ...told, line: sayPlanted(new Date(state.lastSeen - state.age), now) };
  const first = chooseModels(state.items).map(labelOf);
  return { ...told, line: first.length > 0 ? `To begin with: ${first.join(", ")}.` : "" };
}
