import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { join } from "node:path";

/** Playwright, wherever it is installed. The game itself does not need it. */
export function findPlaywright() {
  const global = join(execFileSync("npm", ["root", "-g"], { encoding: "utf8" }).trim(), "x.js");
  for (const from of [import.meta.url, global]) {
    // The core alone will do where the browser is there already.
    for (const name of ["playwright", "playwright-core"]) {
      try {
        return createRequire(from)(name);
      } catch {
        // Try the next one.
      }
    }
  }
  throw new Error("Playwright is missing. Install it with: npm install -g playwright && playwright install chromium");
}
