import { readKept } from "./kept";

/** The switches that this browser remembers, side by side with commas. */
export const TRY_KEY = "terrarium.try";

/** Whether one experiment is on, for a page that doesn't need the whole list of them. The address wins, as in `readTryouts`. */
export function isTried(name: string, search: string): boolean {
  return (new URLSearchParams(search).get("try") ?? readKept(TRY_KEY) ?? "").split(",").includes(name);
}
