/**
 * Takes pictures of landscapes and plants for review.
 *
 *   npm run pictures                          every landscape, and a sheet of them all
 *   npm run pictures -- forest highlands      only these
 *   npm run pictures -- forest --close --empty
 *   npm run pictures -- --plants=grass,fern   plants at five ages, with the first at three seeds
 *   npm run pictures -- --thumbs              small ones for the New jar menu, into public/landscapes
 *   npm run pictures -- --welcome             the two ways to begin, into public/welcome
 *   npm run pictures -- --plant-thumbs        small ones of every plant for the catalogue, into public/thumbs
 *
 * They land in pictures/, which git ignores. It needs Playwright with Chromium, installed for
 * the project or globally, and starts a server of its own.
 */
import { mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { createServer } from "vite";
import { findPlaywright } from "./playwright.mjs";
import { FACTS, welcomeFacts } from "./welcome-facts.mjs";

const args = process.argv.slice(2);
const flag = (name) => args.find((arg) => arg === `--${name}` || arg.startsWith(`--${name}=`));
const value = (name) => flag(name)?.split("=").slice(1).join("=");
const all = readdirSync("src/landscapes").map((file) => file.replace(/\.ts$/, "")).sort();
const chosen = args.filter((arg) => !arg.startsWith("--"));
const names = chosen.length ? chosen : all;
const thumbs = !!flag("thumbs");
const out = value("out") ?? "pictures";

const server = await createServer({ server: { port: 0, open: false }, logLevel: "error", appType: "mpa" });
await server.listen();
const address = `http://localhost:${server.httpServer.address().port}`;
// A cloud machine has no GPU, and draws the same pictures slowly in software.
const graphics = process.platform === "darwin" ? ["--use-angle=metal", "--enable-gpu"] : ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"];
const browser = await findPlaywright().chromium.launch({ args: graphics });
let failed = false;

async function shoot(path, size, file, scale = 1.5) {
  const page = await browser.newPage({ viewport: size, deviceScaleFactor: scale });
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  page.on("console", (message) => {
    // Without a graphics card, taking the picture itself brings on this warning.
    if (message.text().includes("GPU stall due to ReadPixels")) return;
    if (["error", "warning"].includes(message.type())) errors.push(message.text());
    if (message.type() === "info") console.log(message.text());
  });
  await page.goto(address + path);
  try {
    await page.waitForFunction(() => document.body.dataset.ready, undefined, { timeout: 30_000 });
    await page.waitForTimeout(150);
    const picture = await page.screenshot(file.endsWith(".png") ? { path: file } : { path: file, type: "jpeg", quality: 88 });
    console.log(file, await page.evaluate(() => `${document.body.dataset.ready} triangles`));
    return picture;
  } catch (error) {
    errors.push(String(error));
  } finally {
    if (errors.length) {
      failed = true;
      console.error(path, errors.join("\n").slice(0, 3000));
    }
    await page.close();
  }
}

/** A few at a time, to leave the computer some room. */
async function each(list, run, together = 2) {
  const waiting = [...list.entries()];
  const results = [];
  await Promise.all(
    Array.from({ length: together }, async () => {
      for (let next = waiting.shift(); next; next = waiting.shift()) results[next[0]] = await run(next[1]);
    }),
  );
  return results;
}

/** A small picture as the game itself shows it. */
async function small(path, side, file, quality = 0.8) {
  const page = await browser.newPage({ viewport: typeof side === "number" ? { width: side, height: side } : side, deviceScaleFactor: 1 });
  await page.goto(address + path);
  await page.waitForFunction(() => document.body.dataset.ready, undefined, { timeout: 30_000 });
  await page.waitForTimeout(150);
  const png = (await page.screenshot({ type: "png" })).toString("base64");
  const webp = await page.evaluate(async ([data, quality]) => {
    const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
    const canvas = Object.assign(document.createElement("canvas"), { width: image.width, height: image.height });
    canvas.getContext("2d").drawImage(image, 0, 0);
    return canvas.toDataURL("image/webp", quality).split(",")[1];
  }, [png, quality]);
  writeFileSync(file, Buffer.from(webp, "base64"));
  await page.close();
}

async function sheet(pictures, labels, columns, width, file) {
  const page = await browser.newPage({ viewport: { width: columns * width, height: 100 } });
  const cells = pictures.map((picture, i) =>
    picture ? `<figure><img src="data:image/jpeg;base64,${picture.toString("base64")}"><figcaption>${labels[i]}</figcaption></figure>` : "",
  );
  await page.setContent(
    `<style>body{margin:0;display:grid;grid-template-columns:repeat(${columns},1fr);font:14px system-ui}figure{margin:0;position:relative}img{width:100%;display:block}figcaption{position:absolute;left:8px;top:6px;background:#fffc;padding:2px 8px;border-radius:9px}</style>${cells.join("")}`,
  );
  await page.screenshot({ path: file, fullPage: true, type: "jpeg", quality: 86 });
  await page.close();
  console.log(file);
}

try {
  if (flag("plants")) {
    mkdirSync(out, { recursive: true });
    const kinds = (value("plants") || readdirSync("src/sim/plants").map((file) => file.replace(/\.ts$/, "")).join()).split(",");
    const extra = value("view") ? `&${value("view")}` : "";
    const pictures = await each(kinds, (kind) =>
      shoot(`/gallery.html?kind=${kind}${extra}&seeds=1,2,3&days=0,1,4,14&distance=5.4&polar=1.1&gap=1`, { width: 900, height: 640 }, `${out}/plant-${kind}.jpg`),
    );
    if (kinds.length > 1) await sheet(pictures, kinds, Math.min(3, kinds.length), 560, `${out}/plants.jpg`);
  } else if (flag("plant-thumbs")) {
    const page = await browser.newPage();
    page.on("pageerror", (error) => {
      failed = true;
      console.error(String(error));
    });
    await page.goto(`${address}/thumbs.html`);
    await page.waitForFunction(() => document.body.dataset.ready, undefined, { timeout: 60_000 });
    for (const [kind, data] of Object.entries(await page.evaluate(() => window.thumbs))) {
      writeFileSync(`public/thumbs/${kind}.webp`, Buffer.from(data, "base64"));
    }
  } else if (thumbs) {
    mkdirSync("public/landscapes", { recursive: true });
    await each(names, (name) => small(`/picture.html?landscape=${name}&zoom=1.14&whole`, 300, `public/landscapes/${name}.webp`));
  } else if (flag("welcome")) {
    mkdirSync("public/welcome", { recursive: true });
    const { FIRST_LANDSCAPE } = await server.ssrLoadModule("/src/landscape.ts");
    // As young as a planted jar begins: YOUNG in src/app/planting.ts.
    await small(`/picture.html?landscape=${FIRST_LANDSCAPE}&zoom=1.14&whole&age=0.357`, 480, "public/welcome/planted.webp");
    await small(`/picture.html?landscape=${FIRST_LANDSCAPE}&zoom=1.14&whole&empty`, 480, "public/welcome/empty.webp");
    // What stands where the jar will be until it can be drawn, as the game itself shows it.
    const { SHAPES, LIFTED } = await server.ssrLoadModule("/src/app/waiting.ts");
    for (const [shape, aspect] of Object.entries(SHAPES)) {
      const size = shape === "wide" ? { width: Math.round(640 * aspect), height: 640 } : { width: 480, height: Math.round(480 / aspect) };
      const lifted = LIFTED[shape] * (shape === "wide" ? size.height : size.width);
      for (const [what, how] of [["planted", "age=0.357"], ["empty", "empty"]]) {
        await small(`/picture.html?landscape=${FIRST_LANDSCAPE}&game=${lifted}&${how}`, size, `public/welcome/${what}-${shape}.webp`, 0.6);
      }
    }
    writeFileSync(FACTS, JSON.stringify(await welcomeFacts((path) => server.ssrLoadModule(path)), null, 1) + "\n");
  } else {
    mkdirSync(out, { recursive: true });
    const options = ["close", "empty"].filter(flag).map((name) => `&${name}`).join("") + (value("view") ? `&${value("view")}` : "");
    const suffix = ["close", "empty"].filter(flag).map((name) => `-${name}`).join("");
    const pictures = await each(names, (name) =>
      shoot(`/picture.html?landscape=${name}${options}`, { width: 700, height: 700 }, `${out}/${name}${suffix}.jpg`),
    );
    if (names.length > 1) await sheet(pictures, names, Math.min(Math.max(4, Math.ceil(Math.sqrt(names.length))), names.length), names.length > 16 ? 300 : 480, `${out}/landscapes${suffix}.jpg`);
  }
} finally {
  await browser.close();
  await server.close();
}
process.exit(failed ? 1 : 0);
