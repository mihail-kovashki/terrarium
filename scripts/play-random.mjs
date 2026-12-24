/**
 * Plays whole games at random, with every experiment on, to find faults where
 * features meet. After each game it undoes everything, does it all again and
 * loads the page anew, and each time the jar has to be exactly what it was.
 *
 *   npm run play:random                 ten games, about half a minute each
 *   npm run play:random -- 3            three games
 *   npm run play:random -- 1 48213      one game again, with the seed that was printed
 *
 * The seed decides the jar and everything that is done. How fast the computer is
 * still matters a little, so a fault may need the same seed two or three times.
 * It is run by hand after large changes, and needs Playwright like the smoke test.
 */
import { readdirSync } from "node:fs";
import { createServer } from "vite";
import { findPlaywright } from "./playwright.mjs";

const [games = 10, firstSeed = Math.floor(Math.random() * 1e6)] = process.argv.slice(2).map(Number);
const ACTIONS = 70;
const WIDTH = 1366;
const HEIGHT = 820;
const DAY_MS = 86_400_000;

/** Whatever experiments there are, those that are not ready for the others included. */
const tries = readdirSync(new URL("../src/app/tries", import.meta.url)).map((file) => file.replace(/\.ts$/, ""));

const server = await createServer({ server: { port: 0, open: false, hmr: false, watch: null }, logLevel: "error" });
await server.listen();
const address = `${server.resolvedUrls.local[0]}?try=${tries.join(",")}`;
const args = process.platform === "darwin" ? ["--use-angle=metal", "--enable-gpu"] : ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"];
const browser = await findPlaywright().chromium.launch({ args: [...args, "--ignore-gpu-blocklist"] });

/** Everything the player can change. The rest goes on by itself. */
const jarOf = (page) =>
  page.evaluate(() => {
    const { view, age, lastSeen, livedTo, finds, pages, words, nextId, soil, items, ...rest } = window.terrarium.state;
    return JSON.parse(JSON.stringify({ ...rest, soil: [soil.vessel.name, soil.heights], items: items.map(({ age, ...item }) => item) }));
  });
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const differences = (was, is) =>
  Object.keys(was)
    .filter((key) => !same(was[key], is[key]))
    .map((key) => {
      if (key !== "items") return key;
      const only = (these, those) => JSON.stringify(these.filter((item) => !those.some((other) => same(item, other))).slice(0, 2));
      return `items, was ${only(was.items, is.items)} and is ${only(is.items, was.items)}`;
    })
    .join("; ");

/** The same numbers for the same seed. */
function randomFrom(seed) {
  return () => {
    seed = (Math.imul(seed ^ (seed >>> 15), 2246822519) + 0x9e3779b9) >>> 0;
    return seed / 2 ** 32;
  };
}

const KEYS = "ArrowLeft ArrowUp Shift+ArrowRight PageUp PageDown , . < > - = g r n N e h Delete Meta+a Meta+d Meta+c Meta+v Meta+x Meta+z Meta+z Meta+Shift+z".split(" ");
const IN_A_DRAG = "Meta+z Meta+d Escape Delete ArrowLeft PageUp = s r g l p".split(" ");

function actionsOf(page, random) {
  const pick = (list) => list[Math.floor(random() * list.length)];
  const press = (key) => page.keyboard.press(key);
  const somewhere = () => [WIDTH * (0.31 + 0.37 * random()), HEIGHT * (0.52 + 0.23 * random())];
  const click = (selector, at) => page.evaluate(([selector, at]) => document.querySelectorAll(selector)[Math.floor(at * document.querySelectorAll(selector).length)]?.click(), [selector, at]);
  const slide = (selector, at) =>
    page.evaluate(
      ([selector, at]) => {
        const slider = document.querySelector(selector);
        if (!slider) return;
        slider.value = String(Number(slider.min) + (slider.max - slider.min) * at);
        for (const type of ["input", "change"]) slider.dispatchEvent(new Event(type, { bubbles: true }));
      },
      [selector, at],
    );
  const drag = async (steps, held, during) => {
    await page.mouse.move(...somewhere());
    if (held) await page.keyboard.down(held);
    await page.mouse.down();
    await page.mouse.move(...somewhere(), { steps });
    if (during) {
      await press(during);
      await page.mouse.move(...somewhere(), { steps: 3 });
    }
    if (random() < 0.3) await page.waitForTimeout(150);
    await page.mouse.up();
    if (held) await page.keyboard.up(held);
  };
  const brush = async (choose) => {
    await press("s");
    await choose();
    await drag(12);
    await drag(12);
    if (random() < 0.4) await press("Meta+z");
    if (random() < 0.6) await press("Escape");
  };
  return {
    pick,
    place: async () => {
      const buttons = page.locator("#items button:visible");
      const count = await buttons.count();
      if (count === 0) return;
      await buttons.nth(Math.floor(random() * count)).click({ timeout: 1500 }).catch(() => {});
      await page.waitForTimeout(150);
      await page.mouse.click(...somewhere());
    },
    drag: () => drag(8),
    copy: () => drag(8, "Alt"),
    frame: () => drag(8, "Shift"),
    click: () => page.mouse.click(...somewhere()),
    escape: () => press("Escape"),
    key: async () => {
      const key = pick(KEYS);
      await press(key);
      return key;
    },
    "key in a drag": async () => {
      const key = pick(IN_A_DRAG);
      await drag(3, undefined, key);
      await press("Escape");
      return key;
    },
    shape: () => brush(() => press(String(1 + Math.floor(random() * 9)))),
    "spoon or rake": () => brush(() => click(pick(["[data-brush=spoon]", "[data-brush=rake]"]), 0)),
    layer: async () => {
      await press("b");
      await click("#layer-ways button", random());
      await drag(12);
      if (random() < 0.6) await press("Escape");
    },
    mist: async () => {
      await press("w");
      await drag(8);
      await press("w");
    },
    trim: async () => {
      await click("#trim", 0);
      await click("#forms button", random());
    },
    water: () => slide("input#water", random()),
    hour: () => slide("#hour-set", random()),
    season: () => click("#season button", random()),
    "a day": () => click("[data-days='1']", 0),
    "something over the jar": async () => {
      await press(pick(["l", "p", "?"]));
      await page.waitForTimeout(200);
      await press(pick(["Meta+a", "Delete", "ArrowLeft"]));
      await press("Escape");
      await page.waitForTimeout(150);
    },
  };
}

/** A jar from three weeks ago, in any landscape and vessel. */
async function begin(page, random) {
  await page.goto(address);
  const ready = () => page.waitForFunction(() => window.terrarium && document.querySelector("#items button"), undefined, { timeout: 60_000 });
  await ready();
  const about = await page.evaluate(
    async ([land, kind, seed]) => {
      const load = (path) => import(/* @vite-ignore */ path);
      const [{ LANDSCAPES, newJar, vesselOf }, { VESSELS }, { serialize }] = await Promise.all(["/src/landscape.ts", "/src/sim/vessels.ts", "/src/sim/save.ts"].map(load));
      const name = [...LANDSCAPES.keys()][Math.floor(land * LANDSCAPES.size)];
      const vessel = kind < 0.4 ? vesselOf(name) : [...VESSELS.values()][Math.floor(((kind - 0.4) / 0.6) * VESSELS.size)];
      sessionStorage.setItem("jar", serialize(newJar(name, seed, Date.now(), vessel, true)));
      return `${name} in the vessel "${vessel.name}"`;
    },
    [random(), random(), Math.floor(random() * 2 ** 31)],
  );
  // The page saves as it is left, so the jar is only put in place before the next one starts.
  await page.addInitScript(() => {
    const jar = sessionStorage.getItem("jar");
    if (jar) localStorage.setItem("terrarium.save", jar);
    sessionStorage.removeItem("jar");
  });
  const again = async () => {
    await page.reload();
    await ready();
    await page.waitForTimeout(1500);
  };
  await again();
  const { place } = actionsOf(page, random);
  for (let i = 0; i < 8; i++) await place();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(1200);
  await page.evaluate((time) => {
    const jar = JSON.parse(localStorage.getItem("terrarium.save"));
    jar.age += time;
    for (const item of jar.items) item.age += time;
    sessionStorage.setItem("jar", JSON.stringify(jar));
  }, 21 * DAY_MS);
  await again();
  return about;
}

async function play(seed) {
  const random = randomFrom(seed);
  const context = await browser.newContext({ viewport: { width: WIDTH, height: HEIGHT } });
  const page = await context.newPage();
  const faults = [];
  const done = [];
  page.setDefaultTimeout(10_000);
  page.on("pageerror", (error) => faults.push(`error after "${done.at(-1) ?? "opening"}": ${error.stack ?? error}`));
  page.on("console", (message) => {
    if (message.type() === "error") faults.push(`message after "${done.at(-1) ?? "opening"}": ${message.text()}`);
  });
  const position = () => page.evaluate(() => window.terrarium.history.position);
  let about = "";
  try {
    about = await begin(page, random);
    const start = await jarOf(page);
    const { pick, ...actions } = actionsOf(page, random);
    for (let i = 0; i < ACTIONS; i++) {
      const name = pick(Object.keys(actions));
      done.push(name);
      const what = await actions[name]();
      if (what) done[done.length - 1] = `${name} ${what}`;
    }
    for (let i = 0; i < 4; i++) {
      await page.keyboard.press("Escape");
      await page.waitForTimeout(250);
    }
    // Several nudges in a row become one step, a moment after the last.
    await page.waitForTimeout(900);

    const end = await jarOf(page);
    const steps = await position();
    const goTo = async (goal, key) => {
      for (let tries = 0; (await position()) !== goal; tries++) {
        if (tries > steps + 5) return faults.push(`${key} does not lead to step ${goal}`);
        await page.keyboard.press(key);
      }
      await page.waitForTimeout(300);
    };
    const compare = async (when, was) => {
      const is = await jarOf(page);
      if (!same(was, is)) faults.push(`${when}: ${differences(was, is)}`);
    };
    await goTo(0, "Meta+z");
    await compare("undoing everything does not lead back to the start", start);
    await goTo(steps, "Meta+Shift+z");
    await compare("doing everything again does not lead to the end", end);
    await page.waitForTimeout(1000);
    await page.reload();
    await page.waitForFunction(() => window.terrarium);
    await compare("the jar is another after loading the page again", end);
    about += `, ${steps} steps`;
  } catch (error) {
    faults.push(`could not go on after "${done.at(-1) ?? "opening"}": ${error.message}`);
  }
  await context.close();
  console.log(`${faults.length === 0 ? "ok  " : "FAIL"} seed ${seed}: ${about}`);
  for (const fault of new Set(faults)) console.log(`     ${fault}`);
  if (faults.length > 0) console.log(`     what was done: ${done.join(", ")}\n     again: npm run play:random -- 1 ${seed}`);
  return faults.length === 0;
}

console.log(`Switched on: ${tries.join(", ")}`);
let failed = 0;
for (let i = 0; i < games; i++) if (!(await play(firstSeed + i))) failed++;
await browser.close();
await server.close();
console.log(failed === 0 ? "No faults found" : `${failed} of ${games} games had a fault`);
process.exit(failed === 0 ? 0 : 1);
