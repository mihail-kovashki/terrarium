/**
 * Freezes the game as it is now, for people who should keep one version while
 * main moves on. docs/RELEASE.md says when and how.
 *
 *   npm run freeze -- friends-1
 *   npm run freeze -- friends-1 https://where-it-will.be/
 *
 * It checks and builds exactly what is committed, puts the result into
 * `frozen/friends-1`, and marks the commit with a tag of that name. Nothing
 * leaves this computer. The address is only written into the page, so that a
 * link to it shows a picture in a chat.
 */
import { execFileSync } from "node:child_process";
import { cp, mkdir, readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { linkTags } from "./link.mjs";

const name = process.argv[2] ?? "";
const run = (command, ...given) => execFileSync(command, given, { stdio: "inherit", shell: process.platform === "win32" });
const git = (...given) => execFileSync("git", given, { encoding: "utf8" }).trim();
const stop = (why) => {
  console.error(why);
  process.exit(1);
};

if (!/^[a-z]+-\d+$/.test(name)) stop("Give it a name and a number, such as friends-1");
const address = process.argv[3];
try {
  linkTags(address);
} catch {
  stop(`${address} is not a full address, such as https://where-it-will.be/`);
}
// The build reads it from here.
if (address) process.env.TERRARIUM_ADDRESS = address;
if (git("tag", "--list", name) || existsSync(`frozen/${name}`)) stop(`${name} is there already, and a frozen version never changes. Take the next number`);
if (git("status", "--porcelain")) stop("Something is not committed, so nobody could build this version again");

git("tag", "--annotate", name, "--message", `The game as ${name}`);
try {
  run("npm", "ci");
  run("npm", "run", "check");
  run("npm", "run", "smoke");
  await mkdir("frozen", { recursive: true });
  await cp("dist", `frozen/${name}`, { recursive: true });
} catch (error) {
  git("tag", "--delete", name);
  stop(`${name} was not frozen. ${error.message}`);
}
console.log(`frozen/${name} is ready, made from ${git("rev-parse", "--short", "HEAD")}`);
if (!address) console.log("A link to it shows no picture in a chat, because no address was given");
if (/WHOLE_GAME = false/.test(await readFile("src/app/release.ts", "utf8"))) console.log("Its plain address still opens the game with its experiments off");
