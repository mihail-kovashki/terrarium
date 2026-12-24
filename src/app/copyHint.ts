import { DAY_MS } from "../sim/growth";
import type { JarState } from "../sim/state";
import { keep, readKept, readKeptJson } from "./kept";
import { isQuiet } from "./quiet";

const KEY = "terrarium.copies";
/** Set by an earlier version, which spoke only once. */
const TOLD = "terrarium.toldAboutCopies";
/** Nobody hears about copies in their first days with the game. */
const FIRST_DAYS = 3 * DAY_MS;
/** One jar alone is worth a word at this age. Several are at once, and in Safari any jar is. */
const LONG_LIVED = 14 * DAY_MS;
/** How long it is quiet after the first word. Each further one that is passed over doubles it. */
const PAUSE = 14 * DAY_MS;
const LONGEST_PAUSE = 112 * DAY_MS;
/** How long it is quiet after a copy was saved. */
const AFTER_COPY = 30 * DAY_MS;
/** Arriving is for looking at the jar, and for whatever has changed in it. */
const AFTER_MS = 8000;
const AGAIN_MS = 3000;
/** The line goes away by itself after this long. */
const READ_MS = 60_000;

/** What this browser remembers about copies, all in milliseconds since 1970. */
export interface Memory {
  /** The first visit. */
  since: number;
  /** When it last spoke. */
  asked?: number;
  /** How often it has spoken since the last copy. */
  times: number;
  /** When the player last had a copy of everything. */
  saved?: number;
}

interface Jars {
  /** Whether there are others on the shelf. */
  several: boolean;
  /** The open jar. */
  state: Pick<JarState, "age" | "items">;
  safari: boolean;
}

/** Whether it is time for a word about copies. */
export function isTimeForCopy(now: number, { since, asked = -Infinity, times, saved = -Infinity }: Memory, { several, state, safari }: Jars): boolean {
  const lasting = several || (state.items.length > 0 && (safari || state.age >= LONG_LIVED));
  const pause = Math.min(PAUSE * 2 ** Math.max(times - 1, 0), LONGEST_PAUSE);
  return lasting && now - since >= FIRST_DAYS && now - asked >= pause && now - saved >= AFTER_COPY;
}

/** A clock that was wrong once must not silence it for years, so nothing it remembers lies ahead. */
export function readMemory(now: number): Memory {
  const kept = (readKeptJson(KEY) ?? {}) as Partial<Record<keyof Memory, unknown>>;
  const time = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? Math.min(value, now) : undefined);
  const asked = time(kept.asked) ?? (readKept(TOLD) === null ? undefined : now);
  const saved = time(kept.saved);
  const memory: Memory = {
    since: time(kept.since) ?? now,
    times: typeof kept.times === "number" && kept.times >= 0 ? kept.times : asked === undefined ? 0 : 1,
    ...(asked === undefined ? {} : { asked }),
    ...(saved === undefined ? {} : { saved }),
  };
  keep(KEY, JSON.stringify(memory));
  return memory;
}

/** The player has a copy of all their jars now. */
export function copySaved(now: number): void {
  keep(KEY, JSON.stringify({ ...readMemory(now), saved: now, times: 0 }));
}

/** Safari itself, on a Mac or a phone. Others put its name in theirs as well. */
export const isSafari = (agent: string): boolean =>
  /Version\/[\d.]+.*Safari\//.test(agent) && !/Chrom|Android|CriOS|FxiOS|Edg|OPR/.test(agent);

/**
 * Jars live in this browser alone. Now and then, when there is something to
 * lose, one quiet line offers to save all of them in a file. In Safari it says
 * why: after seven days of use without a visit it clears what a page has kept.
 * It doesn't suggest adding the game to the Dock, because the jars would not
 * come along: https://developer.apple.com/videos/play/wwdc2023/10120/
 */
export function createCopyHint(state: JarState, hasOthers: () => boolean): void {
  const safari = isSafari(navigator.userAgent) && !window.matchMedia("(display-mode: standalone)").matches;
  const isTime = () => isTimeForCopy(Date.now(), readMemory(Date.now()), { several: hasOthers(), state, safari });
  if (!isTime()) return;
  const line = document.querySelector<HTMLElement>("#copy-hint")!;
  const save = document.querySelector<HTMLButtonElement>("#copy-hint-save")!;
  const close = () => void (line.hidden = true);
  save.addEventListener("click", () => {
    document.querySelector<HTMLButtonElement>(hasOthers() ? "#save-all" : "#save-copy")!.click();
    close();
  });
  document.querySelector("#copy-hint-close")!.addEventListener("click", close);

  const speak = () => {
    if (!isQuiet()) {
      window.setTimeout(speak, AGAIN_MS);
      return;
    }
    // Another window may have spoken by now, or a copy was saved.
    if (!isTime()) return;
    const now = Date.now();
    const memory = readMemory(now);
    const several = hasOthers();
    line.querySelector("p")!.textContent = copyWords(several, safari);
    save.textContent = several ? "Save all jars" : "Save a copy";
    line.hidden = false;
    window.setTimeout(close, READ_MS);
    keep(KEY, JSON.stringify({ ...memory, asked: now, times: memory.times + 1 }));
  };
  window.setTimeout(speak, AFTER_MS);
}

export function copyWords(several: boolean, safari: boolean): string {
  const why = safari
    ? "Safari clears what a page has kept when you stay away for a week or more."
    : `Your ${several ? "jars live" : "jar lives"} only in this browser.`;
  return `${why} ${several ? "One file with all of them keeps them safe" : "A copy of your own keeps it safe"}, and opens on any computer.`;
}
