/**
 * Plays the built game for a moment in a real browser: it starts without errors,
 * the bar shows, a thing can be put down, and it is still there after a reload.
 *
 *   npm run build && npm run smoke
 *   npm run smoke -- webkit      in Safari's engine, or firefox in Firefox's
 *   npm run smoke -- chromium fingers      only the part for fingers, or mouse for the rest
 *
 * It needs Playwright, installed for the project or globally, and uses its
 * browsers, or else the computer's own Chrome.
 */
import { preview } from "vite";
import { findPlaywright } from "./playwright.mjs";

const server = await preview({ preview: { port: 0, open: false }, logLevel: "error" });
const address = server.resolvedUrls.local[0];
const { chromium, firefox, webkit } = findPlaywright();
const args = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"];
const launch = {
  chromium: () => chromium.launch({ args }).catch(() => chromium.launch({ args, channel: "chrome" })),
  // Without a graphics card, Firefox has to be told that slow drawing will do, and only finds a driver for it beside a screen.
  firefox: () => firefox.launch({ headless: !process.env.DISPLAY, firefoxUserPrefs: { "webgl.force-enabled": true, "webgl.disable-fail-if-major-performance-caveat": true } }),
  webkit: () => webkit.launch(),
};
const [engine = "chromium", part] = process.argv.slice(2);
const browser = await launch[engine]();
const page = await browser.newPage({ viewport: { width: 900, height: 675 } });

/** What a new player downloads before the jar shows, in kilobytes. Raise it only for something that is worth the wait. */
const FIRST_DOWNLOAD_KB = 850;

const problems = [];
const check = (name, fine) => {
  console.log(`${fine ? "ok  " : "FAIL"} ${name}`);
  if (!fine) problems.push(name);
};
page.on("pageerror", (error) => problems.push(String(error)));
page.on("console", (message) => {
  if (message.type() === "error") problems.push(message.text());
});

// Without a graphics card each frame takes long, so frames are asked for one by one.
await page.addInitScript(() => {
  let waiting = [];
  let now = 10_000;
  window.requestAnimationFrame = (run) => waiting.push(run);
  window.frames = (count) => {
    for (let i = 0; i < count; i++) {
      now += 50;
      const due = waiting;
      waiting = [];
      for (const run of due) run(now);
    }
  };
});

/** What the page is loading now. Playwright only says that a page was quiet once, not whether it is quiet now. */
const loading = new Set();
page.on("request", (request) => loading.add(request));
for (const over of ["requestfinished", "requestfailed"]) page.on(over, (request) => loading.delete(request));
/** Models that are still on their way when the page is left would be reported as broken by some browsers. */
const arrived = async () => {
  const late = Date.now() + 15_000;
  for (let quiet = 0; quiet < 5 && Date.now() < late; quiet = loading.size === 0 ? quiet + 1 : 0) await page.waitForTimeout(150);
};

/** The game with its experiments off, whatever the plain address opens. */
const BEFORE = "?game=before";
/** What the friends get. */
const WHOLE = "?game=whole";
/** The jar shows once its programs are made, with a frame that has to be asked for here. */
const showing = (page) =>
  page.waitForFunction(
    () => {
      // Every window has something of this name. Only on a page whose frames are held is it a function.
      if (typeof window.frames === "function") window.frames(1);
      return document.querySelector("#items button") && !document.querySelector("#coming");
    },
    undefined,
    { polling: 100, timeout: 60_000 },
  );

const open = async (search = BEFORE) => {
  await arrived();
  await page.goto(address + search);
  await showing(page);
  await page.evaluate(() => window.frames(2));
};
const placed = () =>
  page.evaluate(() => JSON.parse(localStorage.getItem("terrarium.save") ?? "{}").items?.length ?? 0);

/** On the bench of a phone: drags the first thing into the jar, and zooms with another in hand. */
async function fingers() {
  const phone = await browser.newPage({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true });
  phone.on("pageerror", (error) => problems.push(String(error)));
  await phone.goto(`${address}${BEFORE}&try=bench`);
  await showing(phone);
  const touches = await phone.context().newCDPSession(phone);
  const touch = (type, ...points) => touches.send("Input.dispatchTouchEvent", { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) });
  const inJar = () => phone.evaluate(() => new Promise((done) => setTimeout(() => done(JSON.parse(localStorage.getItem("terrarium.save") ?? "{}").items?.length ?? 0), 2500)));
  const { x, y, width, height } = await phone.locator("#items button img").first().boundingBox();
  const [fromX, fromY] = [x + width / 2, y + height / 2];
  await touch("touchStart", [fromX, fromY]);
  for (let i = 1; i <= 10; i++) {
    await touch("touchMove", [fromX + ((190 - fromX) * i) / 10, fromY + ((390 - fromY) * i) / 10]);
    await phone.waitForTimeout(50);
  }
  await touch("touchEnd");
  const before = await inJar();
  check("a finger can drag something into the jar", before === 1);
  // Flat at first, which scrolls the tray, and only then up into the jar.
  await touch("touchStart", [fromX, fromY]);
  for (let i = 1; i <= 8; i++) {
    await touch("touchMove", [fromX + i * 15, fromY - i]);
    await phone.waitForTimeout(50);
  }
  for (let i = 1; i <= 8; i++) {
    await touch("touchMove", [fromX + 120 + i * 10, fromY - i * 25]);
    await phone.waitForTimeout(50);
  }
  await touch("touchEnd");
  check("a finger that began by scrolling can still take something out", (await inJar()) === 2);
  const placedByNow = await inJar();
  await phone.locator("#items button").nth(1).tap();
  await touch("touchStart", [150, 350]);
  await touch("touchStart", [150, 350], [240, 350]);
  for (let i = 1; i <= 5; i++) await touch("touchMove", [150 - i * 6, 350], [240 + i * 6, 350]);
  await touch("touchEnd", [120, 350]);
  await touch("touchEnd");
  check("zooming with two fingers puts nothing in the jar", (await inJar()) === placedByNow);
  await phone.setViewportSize({ width: 360, height: 560 });
  await phone.waitForTimeout(500);
  const inSight = await phone.evaluate(() => {
    const edge = document.querySelector("#bench-tray").getBoundingClientRect().right;
    const third = document.querySelectorAll("#items button")[2].getBoundingClientRect();
    return document.querySelector("#steps").checkVisibility() && third.left + third.width / 2 < edge;
  });
  check("undo and the list of steps leave room for three things on a narrow phone", inSight);
  await phone.close();
}

/** Gives the jar away in a link, and opens that as somebody else: wrapped until it is touched, and only then kept. */
async function gifts() {
  await open(`${BEFORE}&try=gift`);
  const { seed } = await page.evaluate(() => JSON.parse(localStorage.getItem("terrarium.save")));
  await page.evaluate(() => document.querySelector("#give").click());
  // Rather a clear fault than a check that never ends.
  const late = new Promise((_, fail) => setTimeout(() => fail(new Error("The jar was not packed into a link")), 90_000));
  const packed = page.evaluate(async () => {
    const field = (id, value) => {
      const input = document.querySelector(id);
      input.value = value;
      input.dispatchEvent(new Event("input"));
    };
    field("#giving-from", "Somebody");
    field("#giving-words", "For you");
    const copied = new Promise((done) => {
      Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async (text) => done(text) } });
    });
    const button = document.querySelector("#giving-copy");
    while (button.disabled) await new Promise((done) => setTimeout(done, 50));
    // It is packed with the last letter that was written.
    await new Promise((done) => setTimeout(done, 1000));
    button.click();
    return copied;
  });
  const gift = await Promise.race([packed, late]);
  const friend = await browser.newContext();
  const table = await friend.newPage();
  table.on("pageerror", (error) => problems.push(String(error)));
  await table.goto(gift);
  await table.waitForFunction(() => document.querySelector(".gift-tag"), undefined, { polling: 100, timeout: 60_000 });
  const wrapped = await table.evaluate(() => document.querySelector(".gift-tag").textContent.includes("Somebody") && localStorage.getItem("terrarium.save") === null);
  await table.evaluate(() => document.querySelector(".gift").click());
  const unwrapped = await table
    .waitForFunction((seed) => document.querySelector(".gift-words")?.textContent === "For you" && JSON.parse(localStorage.getItem("terrarium.save")).seed === seed && location.hash === "", seed, { polling: 100, timeout: 60_000 })
    .then(() => true, () => false);
  check("a jar can be given in a link, and is kept only once it is opened", wrapped && unwrapped);

  // It goes back with something new in it, to somebody who left theirs alone.
  const back = await table.evaluate(async () => {
    const copied = new Promise((done) => {
      Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async (text) => done(text) } });
    });
    document.querySelector("#items button").click();
    document.querySelector("#scene").focus();
    await new Promise((done) => setTimeout(done, 1500));
    document.querySelector("#give").click();
    const button = document.querySelector("#giving-copy");
    while (button.disabled) await new Promise((done) => setTimeout(done, 50));
    await new Promise((done) => setTimeout(done, 1000));
    button.click();
    return copied;
  });
  // Both pages would draw at the same time, and without a graphics card one of them then waits for half a minute or longer.
  await table.close();
  await arrived();
  await page.goto("about:blank");
  await page.goto(back);
  await page.waitForFunction(() => document.querySelector(".gift-tag"), undefined, { polling: 100, timeout: 60_000 });
  const known = await page.evaluate(() => document.querySelector(".gift-tag").textContent.includes("Your jar is back"));
  await page.evaluate(() => document.querySelector(".gift").click());
  const home = await page
    .waitForFunction((seed) => {
      const jar = JSON.parse(localStorage.getItem("terrarium.save"));
      return jar.seed === seed && jar.hands.length === 2 && document.querySelector(".gift-changes") !== null;
    }, seed, { polling: 100, timeout: 60_000 })
    .then(() => true, () => false);
  check("and it is known again when it comes back", known && home);
  await friend.close();
}

/** After an update the files of the version before are gone, while some pages still ask for them. */
async function updates() {
  const ready = (old) => old.waitForFunction(() => !document.querySelector("#coming") && document.querySelector("#items button"), undefined, { polling: 100, timeout: 40_000 });
  // The page that the browser kept asks for a file that is no longer there, and the one it then loads does not. It may be any of the files that follow each other.
  for (const part of ["index", "load", "main"]) {
    // A browser that had the game before would not ask for it.
    const context = await browser.newContext();
    const old = await context.newPage();
    old.on("pageerror", (error) => problems.push(String(error)));
    let pages = 0;
    old.on("framenavigated", () => pages++);
    await old.route(new RegExp(`/assets/${part}-[^/]*\\.js$`), (route) => (pages < 2 ? route.fulfill({ status: 404 }) : route.continue()));
    await old.goto(`${address}${BEFORE}&try=gift`);
    await old.waitForFunction(() => performance.getEntriesByType("navigation")[0]?.type === "reload", undefined, { polling: 100, timeout: 40_000 }).catch(() => {});
    await ready(old);
    check(`a page from before an update loads once more by itself (${part})`, pages === 2);
    await context.close();
  }
  const before = await browser.newContext();
  const old = await before.newPage();
  old.on("pageerror", (error) => problems.push(String(error)));
  await old.goto(`${address}${BEFORE}&try=gift`);
  await ready(old);
  // Both parts that the game fetches for later, which come in any order.
  await old.waitForFunction(() => ["gift", "filmBar"].every((part) => performance.getEntriesByType("resource").some(({ name }) => new RegExp(`/${part}-[^/]*\\.js$`).test(name))), undefined, { polling: 100, timeout: 30_000 });
  await old.waitForTimeout(500);
  await old.route(/\/assets\//, (route) => route.fulfill({ status: 404 }));
  // The other page would go on drawing beside this one.
  await arrived();
  await page.goto("about:blank");
  const link = await old.evaluate(async () => {
    const copied = new Promise((done) => {
      Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async (text) => done(text) } });
      setTimeout(() => done(""), 30_000);
    });
    document.querySelector("#give").click();
    // It does nothing until the link is there, which takes a slow computer a while.
    const pressing = setInterval(() => document.querySelector("#giving-copy").click(), 500);
    return copied.finally(() => clearInterval(pressing));
  });
  check("a page that was open during an update can still give a jar away", link.includes("#jar="));
  await before.close();
}

/** On a computer: the first moments, a reload, and then the bench with everything there is. */
async function mouse() {
  await open();
  const kilobytes = await page.evaluate(() => {
    const files = performance.getEntriesByType("resource");
    const main = files.find(({ name }) => /\/main-[^/]*\.js$/.test(name));
    // Whatever starts after the game itself has arrived does not hold it up.
    const first = files.filter(({ startTime }) => startTime <= (main?.responseEnd ?? Infinity));
    return Math.round(first.reduce((sum, { encodedBodySize }) => sum + encodedBodySize, 0) / 1000);
  });
  check(`the first download is ${kilobytes} KB, and at most ${FIRST_DOWNLOAD_KB}`, kilobytes > 0 && kilobytes <= FIRST_DOWNLOAD_KB);
  const hidden = await page.evaluate(() =>
    [...document.querySelectorAll("#items > button, #more, #shape, #undo, #sound")]
      .filter((button) => button.offsetWidth === 0)
      .map((button) => button.textContent.trim() || button.id),
  );
  check(`the bar's buttons show${hidden.length ? `, but not ${hidden.join(", ")}` : ""}`, hidden.length === 0);

  await page.locator("#items button").first().click({ timeout: 40_000 });
  await page.mouse.move(450, 440);
  await page.evaluate(() => window.frames(1));
  await page.mouse.click(450, 440);
  await page.evaluate(() => window.frames(2));
  // Saving waits for a quiet moment, which takes a while to come on a slow machine.
  for (let i = 0; i < 40 && (await placed()) !== 1; i++) await page.waitForTimeout(250);
  check("something can be put in the jar", (await placed()) === 1);

  await open();
  check("it is still there after a reload", (await placed()) === 1);

  // Nothing may happen to a jar behind something that covers it.
  const saved = async () => {
    // A page that is left saves at once, however busy this machine is.
    return page.evaluate(() => {
      window.frames(3);
      window.dispatchEvent(new Event("pagehide"));
      return JSON.parse(localStorage.getItem("terrarium.save"));
    });
  };
  await page.keyboard.press("l");
  await page.keyboard.press("Control+a");
  await page.keyboard.press("Control+x");
  await page.keyboard.press("Escape");
  check("the jar behind the shelf is out of reach", (await saved()).items.length === 1);

  // Who plays with the keyboard comes back to where they were.
  await page.keyboard.press("Tab");
  await page.focus(".jar summary");
  await page.keyboard.press("Enter");
  await page.focus("#new-jar");
  await page.keyboard.press("Enter");
  await page.waitForSelector("#chooser[open]");
  await page.keyboard.press("Escape");
  let where = "";
  for (let tries = 0; tries < 20 && where !== "SUMMARY"; tries++) {
    where = await page.evaluate(() => {
      window.frames(3);
      return document.activeElement.tagName;
    });
    // The browser lets go of a hidden place with a frame of its own.
    await page.waitForTimeout(50);
  }
  check("closing a window leads back to the menu it came from", where === "SUMMARY");

  // Turning the jar while the shelf opens once broke the camera, and the save with it.
  await page.mouse.move(120, 200);
  await page.mouse.down();
  await page.mouse.move(150, 210, { steps: 3 });
  await page.keyboard.press("l");
  await page.mouse.move(300, 260, { steps: 3 });
  await page.keyboard.press("Escape");
  await page.mouse.move(310, 262, { steps: 2 });
  await page.mouse.up();
  const { view } = await saved();
  check("the camera survives the shelf in the middle of a turn", [view.azimuth, view.polar, view.distance].every(Number.isFinite));

  // Undo takes back one step, also when that is still being done: here a nudge, and in the middle of a stroke.
  await open();
  const before = await saved();
  await page.keyboard.press("n");
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(1200);
  const nudged = await saved();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Control+z");
  const places = ({ items }) => items.map(({ x }) => x).join();
  check("undo right after a nudge takes back only that", places(nudged) !== places(before) && places(await saved()) === places(nudged));

  // Grabbing one thing of a group chooses all of it, and the drag is one step.
  await open();
  await page.keyboard.press("Control+a");
  await page.keyboard.press("Control+d");
  await page.evaluate(() => window.frames(3));
  await page.keyboard.press("Control+a");
  await page.keyboard.press("g");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  const spots = ({ items }) => JSON.stringify(items.map(({ id, x, z }) => [id, x, z]));
  const together = await saved();
  // Wherever the camera has turned to by now, some of these places are on one of the things.
  let dragged = together;
  let grabbed = 450;
  for (let x = 250; x <= 650 && spots(dragged) === spots(together); x += 20) {
    for (const y of [400, 430, 460, 490]) {
      await page.mouse.move(x, y);
      await page.evaluate(() => window.frames(1));
      if (!(await page.evaluate(() => document.querySelector("#scene").style.cursor === "pointer"))) continue;
      grabbed = x;
      await page.mouse.down();
      for (let i = 1; i <= 6; i++) {
        await page.mouse.move(x + i * 6, y + i * 2);
        await page.evaluate(() => window.frames(1));
      }
      await page.mouse.up();
      dragged = await saved();
      break;
    }
  }
  check("a group can be dragged by one of its things", spots(dragged) !== spots(together));
  await page.keyboard.press("Control+z");
  check("and that can be undone", spots(await saved()) === spots(together));

  // While a picture is taken, a drag looks for the view and leaves everything where it stands.
  await page.keyboard.press("Escape");
  await page.keyboard.press("p");
  for (const y of [360, 390, 420, 450, 480]) {
    await page.mouse.move(grabbed, y);
    await page.mouse.down();
    await page.mouse.move(grabbed + 12, y + 4, { steps: 3 });
    await page.mouse.up();
    await page.mouse.move(grabbed, y);
    await page.mouse.down();
    await page.mouse.move(grabbed - 12, y - 4, { steps: 3 });
    await page.mouse.up();
  }
  await page.keyboard.press("p");
  check("turning the jar for a picture moves nothing in it", spots(await saved()) === spots(together));

  // A jar has to survive leaving the browser, with its name.
  await page.evaluate(() => localStorage.setItem("terrarium.names", JSON.stringify({ [JSON.parse(localStorage.getItem("terrarium.save")).seed]: "Traveller" })));
  const leaving = await saved();
  const [copy] = await Promise.all([page.waitForEvent("download"), page.evaluate(() => document.querySelector("#save-copy").click())]);
  const elsewhere = await browser.newContext();
  const there = await elsewhere.newPage();
  there.on("pageerror", (error) => problems.push(String(error)));
  await there.goto(address + BEFORE);
  await showing(there);
  await there.setInputFiles("#copy-file", await copy.path());
  const arrivedThere = await there
    .waitForFunction(
      ([seed, items]) => {
        const jar = JSON.parse(localStorage.getItem("terrarium.save") ?? "{}");
        return jar.seed === seed && jar.items.length === items && JSON.parse(localStorage.getItem("terrarium.names") ?? "{}")[seed] === "Traveller";
      },
      [leaving.seed, leaving.items.length],
      { polling: 100, timeout: 15_000 },
    )
    .then(() => true, () => false);
  check("a copy of the jar opens in another browser, with its name", arrivedThere);
  await elsewhere.close();

  // The whole game and the one with its experiments off share their jars, so that a jar can go from either to the other.
  const standing = ({ seed, landscape, soil, items }) => JSON.stringify([seed, landscape, soil, items.map(({ id, model, seed, x, z, turn, lift, tilt, scale }) => [id, model, seed, x, z, turn, lift, tilt, scale])]);
  const left = standing(await saved());
  await open(WHOLE);
  check("a jar stands in the whole game as it was left", standing(await saved()) === left);
  const words = await page.evaluate(() => {
    document.querySelector(".time").open = true;
    document.querySelector("#view-help").click();
    const text = document.body.innerText;
    document.querySelector("#help").close();
    document.querySelector(".time").open = false;
    return { trying: text.match(/[^\n]*(being tried|experiment|before it is final|as it is$)[^\n]*/i)?.[0], version: /Version \S+/.test(text) };
  });
  check(`the whole game says nothing about trying${words.trying ? `, but "${words.trying}"` : ""}`, !words.trying);
  check("the version is under Settings", words.version);
  await open();
  check("and it goes back as well", standing(await saved()) === left);

  const newcomer = await browser.newPage({ viewport: { width: 900, height: 675 } });
  newcomer.on("pageerror", (error) => problems.push(String(error)));
  await newcomer.goto(`${address}${WHOLE}`);
  await newcomer.locator("#welcome .ways button").first().click({ timeout: 30_000 });
  const planted = await newcomer
    .waitForFunction(() => JSON.parse(localStorage.getItem("terrarium.save") ?? "{}").items?.length > 3, undefined, { polling: 250, timeout: 30_000 })
    .then(() => true, () => false);
  check("a newcomer can begin with a planted jar", planted);
  await newcomer.close();

  // The bench gathers the controls of the page, so a change to them can break it. All other experiments are on as well.
  await open(WHOLE);
  // Without a graphics card, a busy computer needs many seconds for the first pictures, and the page answers nothing meanwhile.
  for (const drawer of ["Ground", "Time", "Ground", "Plant", "Water", "Plant"]) {
    await page.locator(".drawer", { hasText: drawer }).click({ timeout: 40_000 });
    const opened = await page.evaluate(() => {
      const panes = [...document.querySelectorAll("#bench .pane")].filter((pane) => pane.offsetWidth > 0).length;
      return panes === 1 && document.querySelector(".drawer[aria-pressed=true]")?.textContent;
    });
    check(`the bench opens its drawer ${drawer}`, opened === drawer);
  }
  await page.locator(".drawer", { hasText: "Water" }).click({ timeout: 40_000 });
  await page.locator("#wipe").click({ timeout: 40_000 });
  check("the mister can wipe the glass as well", (await page.locator("#wipe").getAttribute("aria-pressed")) === "true");
  await page.locator(".drawer", { hasText: "Plant" }).click({ timeout: 40_000 });
  const plain = await page.evaluate(() => [...document.querySelectorAll("#brushes button, #other-brushes button")].filter((button) => !button.querySelector("svg")).map((button) => button.textContent));
  check(`every brush on the bench has its drawing${plain.length ? `, but not ${plain.join(", ")}` : ""}`, plain.length === 0);
  await page.locator("#more").click({ timeout: 40_000 });
  await page.locator("#tiles button").first().click({ timeout: 40_000 });
  check("the bench shows everything there is, and something can be taken from it", await page.evaluate(() => document.querySelector("#catalogue").hidden));
  await arrived();
}

try {
  if (part !== "fingers") await mouse();
  if (part !== "fingers") {
    await gifts();
    await updates();
  }
  // Only Chromium lets a test move a finger, or two of them.
  if (engine === "chromium" && part !== "mouse") await fingers();
} catch (error) {
  problems.push(String(error));
  problems.push(`The page says: ${await page.evaluate(() => (document.querySelector("#trouble:not([hidden])") ?? document.body).innerText).catch(() => "nothing")}`);
} finally {
  await browser.close();
  await server.close();
}
if (problems.length) console.error(problems.join("\n"));
process.exit(problems.length ? 1 : 0);
