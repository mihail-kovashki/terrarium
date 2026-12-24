/**
 * Rehearses the move to another address, with two addresses on this computer:
 * a full shelf, a move that is cut short, a second try, a new place where
 * somebody has played already, one without room, and a page that has no
 * business with it. docs/HOSTING.md says when the real one comes.
 *
 *   npm run try-moving
 *   npm run try-moving -- webkit      in Safari's engine, or firefox in Firefox's
 *   npm run try-moving -- chromium pictures      also saves what the pages look like, in pictures/
 */
import { mkdir, readFile, rm } from "node:fs/promises";
import { build, preview } from "vite";
import { buildMoving } from "./moving.mjs";
import { findPlaywright } from "./playwright.mjs";

const [engine = "chromium", pictures] = process.argv.slice(2);
/** To a browser these are three different places, although one computer serves them all. */
const [OLD, NEW, STRANGER] = ["http://localhost:4611", "http://127.0.0.1:4612", "http://127.0.0.1:4613"];
const FOLDER = "frozen/trying";

process.env.TERRARIUM_MOVED_FROM = `https://even-older.example ${OLD}`;
await rm(FOLDER, { recursive: true, force: true });
await build({ logLevel: "error", build: { outDir: `${FOLDER}/new` } });
await buildMoving(NEW, `${FOLDER}/old`);
const serve = (folder, address) =>
  preview({ configFile: false, logLevel: "error", build: { outDir: `${FOLDER}/${folder}` }, preview: { host: new URL(address).hostname, port: Number(new URL(address).port), strictPort: true, open: false } });
const servers = [await serve("old", OLD), await serve("new", NEW), await serve("old", STRANGER)];

const args = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"];
const browser = await findPlaywright()[engine].launch(engine === "chromium" ? { args } : {});

const problems = [];
const check = (name, fine, why = "") => {
  console.log(`${fine ? "ok  " : "FAIL"} ${name}${fine ? "" : ` ${why}`}`);
  if (!fine) problems.push(name);
};

const save = JSON.parse(await readFile("tests/saves/v23.json", "utf8"));
/** A jar with a word of its own, so that no two are the same. `letters` makes it as large as a full one. */
const jar = (seed, letters = 0) => JSON.stringify({ ...save, seed, pages: [{ ...save.pages?.[0], at: 1, age: 1, words: `Jar ${seed} ` + "x".repeat(letters) }] });
const TREE = JSON.stringify({ version: 1, seed: 7, age: 9e8, deeds: [], lastSeen: 1, since: 1 });
const shelf = (from, many, letters) => JSON.stringify(Array.from({ length: many }, (_, i) => jar(from + i, letters)));
const HOME = {
  "terrarium.save": jar(1),
  "terrarium.before": shelf(100, 5),
  "terrarium.bonsai": TREE,
  "terrarium.names": JSON.stringify({ 1: "Мъх", 100: "Hill" }),
  "terrarium.begun": "yes",
  "terrarium.muted": "yes",
};

/** A browser of its own, with these things kept at the two addresses. */
async function visit(old, there = {}) {
  const context = await browser.newContext({ viewport: { width: 900, height: 675 }, deviceScaleFactor: pictures ? 2 : 1 });
  for (const [address, kept] of [[OLD, old], [NEW, there]]) {
    const page = await context.newPage();
    // A picture, so that nothing of the game runs yet.
    await page.goto(`${address}/icon.svg`);
    await page.evaluate((kept) => Object.entries(kept).forEach(([key, text]) => localStorage.setItem(key, text)), kept);
    await page.close();
  }
  const page = await context.newPage();
  await page.goto(OLD);
  return { context, page };
}
const kept = (page) => page.evaluate(() => Object.fromEntries(Object.keys(localStorage).map((key) => [key, localStorage.getItem(key)])));
const keptAt = async (context, address) => {
  const page = await context.newPage();
  await page.goto(`${address}/icon.svg`);
  const all = await kept(page);
  await page.close();
  return all;
};
const press = async (page) => {
  const opens = page.waitForEvent("popup");
  await page.click("#bring");
  return opens;
};
const reads = (page, title) => page.waitForFunction((title) => document.querySelector("#title")?.textContent === title, title, { timeout: 30_000 }).then(() => true, () => false);
const bring = async (page) => {
  const arriving = await press(page);
  const [here, there] = await Promise.all([reads(page, "Everything has arrived"), arriving.waitForSelector("#open:not([hidden])", { timeout: 30_000 }).then(() => true, () => false)]);
  return { arriving, fine: here && there };
};
const same = (one, other) => Object.keys(one).every((key) => one[key] === other[key]);
const without = ({ "terrarium.moved": _, ...rest }) => rest;
const seeds = ({ "terrarium.save": open, "terrarium.before": others = "[]" }) => [JSON.parse(open).seed, ...JSON.parse(others).map((text) => JSON.parse(text).seed)].join();
const picture = async (page, name) => {
  if (!pictures) return;
  await mkdir("pictures", { recursive: true });
  await page.screenshot({ path: `pictures/moving-${name}.png` });
};

try {
  {
    // About as much as a browser keeps for one address, which is five million letters.
    const full = { ...HOME, "terrarium.before": shelf(100, 60, 60_000), "terrarium.older": JSON.stringify([{ seed: 1, version: 3, at: 1, text: "x".repeat(200_000) }]) };
    const { context, page } = await visit(full);
    await picture(page, "asks");
    const { arriving, fine } = await bring(page);
    await picture(page, "goodbye");
    await picture(arriving, "arrived");
    check("a full shelf arrives, and both pages say so", fine && /61 jars and 1 tree/.test(await arriving.textContent("#says")), await arriving.textContent("#says"));
    check("every letter of it is the same", same(full, await kept(arriving)));
    check("the old address keeps what it had", JSON.stringify(Object.entries(without(await kept(page))).sort()) === JSON.stringify(Object.entries(full).sort()));
    const errors = [];
    arriving.on("pageerror", (error) => errors.push(String(error)));
    await arriving.click("#open");
    await arriving.waitForSelector("#bench:not([hidden]), .bar:not([hidden])", { timeout: 60_000 });
    await arriving.waitForTimeout(3000);
    const now = await kept(arriving);
    check("the game opens there with the jar that was open", JSON.parse(now["terrarium.save"]).seed === 1 && JSON.parse(now["terrarium.before"]).length === 60 && errors.length === 0, errors.join());
    await page.reload();
    check("later, the old address says where the jars are", (await page.textContent("#title")) === "Terrarium has moved" && (await page.getAttribute("#open", "href")) === `${NEW}/`);
    await context.close();
  }
  {
    const { context, page } = await visit(HOME);
    // The part that takes the jars in never comes, as when the connection is lost.
    await context.route(/moveIn-/, () => {});
    const first = await press(page);
    await first.waitForSelector("#says");
    await page.waitForTimeout(500);
    await first.close();
    check("a move that is cut short says so", await reads(page, "Your jars are still here"));
    await picture(page, "interrupted");
    check("and has changed nothing at either address", Object.keys(await keptAt(context, NEW)).length === 0 && same(HOME, await kept(page)));
    const [file] = await Promise.all([page.waitForEvent("download"), page.click("#file")]);
    const inFile = JSON.parse(await readFile(await file.path(), "utf8"));
    check("the file has everything, too", inFile.jars.length === 6 && inFile.trees.length === 1 && inFile.jars[0].beside.name === "Мъх");
    await context.unroute(/moveIn-/);
    const again = await press(page);
    // Loaded anew in the middle of it.
    await again.reload();
    check("the next try brings everything, also when the new page is loaded anew", (await reads(page, "Everything has arrived")) && same(HOME, await keptAt(context, NEW)));

    // Somebody goes on at the new address, and then comes back to the old one and presses once more.
    await again.evaluate((text) => localStorage.setItem("terrarium.save", text), jar(1, 10));
    await page.reload();
    const before = await kept(again);
    const { arriving, fine } = await bring(page);
    check("a second time brings nothing twice", fine && JSON.stringify(before) === JSON.stringify(await kept(arriving)), await arriving.textContent("#says"));
    await context.close();
  }
  {
    const there = { "terrarium.save": jar(50), "terrarium.before": JSON.stringify([jar(51), jar(100)]), "terrarium.names": JSON.stringify({ 100: "Mine", 50: "New" }), "terrarium.sharpness": "1" };
    const { context, page } = await visit(HOME, there);
    const { arriving } = await bring(page);
    const now = await kept(arriving);
    check("jars that are there already stay, and the others join them on the shelf", seeds(now) === "50,51,100,101,102,103,104,1", seeds(now));
    check("with their names, of which the ones given there count", now["terrarium.names"] === JSON.stringify({ 1: "Мъх", 50: "New", 100: "Mine" }), now["terrarium.names"]);
    await context.close();
  }
  {
    const there = { "terrarium.save": jar(50), "terrarium.before": shelf(200, 50, 60_000) };
    const { context, page } = await visit({ ...HOME, "terrarium.before": shelf(100, 50, 60_000) }, there);
    const arriving = await press(page);
    check("without room, the old address says so", (await reads(page, "Your jars are still here")) && /room/.test(await page.textContent("#says")));
    const now = await kept(arriving);
    check("and the new one is as it was", same(there, now) && Object.keys(now).length === 2);
    await context.close();
  }
  {
    const { context, page } = await visit({}, { "terrarium.save": jar(50) });
    await page.goto(`${STRANGER}/icon.svg`);
    const [arriving] = await Promise.all([
      page.waitForEvent("popup"),
      page.evaluate((to) => {
        const page = window.open(`${to}/arriving.html`);
        setInterval(() => page.postMessage({ terrarium: "jars", kept: { "terrarium.save": "{}", "terrarium.muted": "yes" }, gift: "" }, "*"), 100);
      }, NEW),
    ]);
    await arriving.waitForTimeout(1500);
    check("a page from anywhere else can put nothing there", JSON.stringify(await kept(arriving)) === JSON.stringify({ "terrarium.save": jar(50) }));
    await arriving.close();
    await page.goto(`${OLD}/#jar=abc`);
    await page.waitForURL(`${NEW}/#jar=abc`, { timeout: 10_000, waitUntil: "commit" }).catch(() => {});
    check("somebody without jars is sent on, with the gift in the link", page.url() === `${NEW}/#jar=abc`, page.url());
    await context.close();
  }
} finally {
  await browser.close();
  await Promise.all(servers.map((server) => server.close()));
  await rm(FOLDER, { recursive: true, force: true });
}
console.log(problems.length === 0 ? "\nThe move works" : `\n${problems.length} things went wrong`);
process.exit(problems.length === 0 ? 0 : 1);
