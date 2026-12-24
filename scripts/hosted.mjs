/**
 * Asks an address whether it serves a frozen version as it should. It only
 * reads, as a browser would.
 *
 *   npm run hosted -- friends-1 https://where-it-is.example/
 */
import { existsSync } from "node:fs";
import { ask } from "./ask-host.mjs";

const [name = "", address = ""] = process.argv.slice(2);
const folder = `frozen/${name}`;
if (!name || !existsSync(`${folder}/index.html`)) stop(`There is no frozen version ${name}. Say which one is there: npm run hosted -- friends-1 https://where-it-is.example/`);
if (!URL.canParse(address)) stop("Give the full address as well, such as https://where-it-is.example/");

const answers = await ask(folder, address);
for (const { fine, says, why } of answers) console.log(`${fine ? "ok  " : "FAIL"} ${says}${fine || !why ? "" : `\n       ${why}`}`);
const wrong = answers.filter(({ fine }) => !fine).length;
console.log(wrong === 0 ? `\n${name} is served right at ${address}` : `\n${wrong} of ${answers.length} are not right. docs/HOSTING.md says what to do`);
process.exitCode = wrong === 0 ? 0 : 1;

function stop(why) {
  console.error(why);
  process.exit(1);
}
