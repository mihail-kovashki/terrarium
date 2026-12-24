import { execFileSync } from "node:child_process";

/**
 * The name of what is checked out: the tag of a frozen version, such as
 * `friends-1`, or else the nearest tag and the commit. It ends in `-changed`
 * when there is something that was not committed.
 */
export function version() {
  try {
    return execFileSync("git", ["describe", "--tags", "--always", "--dirty=-changed"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return "unknown";
  }
}
