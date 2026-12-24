/**
 * Takes the same pictures with two checkouts and says how far they are apart.
 *
 *   npm run compare -- ../terrarium-main              sixteen landscapes, by day, close up and by night
 *   npm run compare -- ../terrarium-main forest,reef  only these
 *
 * Those that differ land in pictures/compare: before, after, and the difference eight times as strong.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { createServer } from "vite";
import { findPlaywright } from "./playwright.mjs";

const [other, names] = process.argv.slice(2);
if (!other) throw new Error("Which checkout should this one be compared with?");
const landscapes = names?.split(",") ?? ["forest", "hot-spring", "kelp-forest", "fog-forest", "sunken-reef", "dry-sands", "highlands", "ink-landscape", "waterfall-gorge", "jungle-floor", "mangrove-edge", "paper-garden", "candle-grotto", "tiny-village", "glow-cave", "aurora-snow"];
const WAYS = { day: "", close: "&close", night: "&hour=22.5" };
const out = "pictures/compare";
mkdirSync(out, { recursive: true });

const servers = [];
for (const root of [other, "."]) {
  const server = await createServer({ root: resolve(root), configFile: resolve(root, "vite.config.js"), server: { port: 0, open: false, hmr: false, watch: null }, logLevel: "error", appType: "mpa" });
  await server.listen();
  servers.push({ server, address: `http://localhost:${server.httpServer.address().port}` });
}
const graphics = process.platform === "darwin" ? ["--use-angle=metal", "--enable-gpu"] : ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"];
const browser = await findPlaywright().chromium.launch({ args: graphics });
const judge = await browser.newPage();

async function shoot(address, landscape, way) {
  const page = await browser.newPage({ viewport: { width: 900, height: 675 }, deviceScaleFactor: 2 });
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
  try {
    await page.goto(`${address}/picture.html?landscape=${landscape}${way}`);
    await page.waitForFunction(() => document.body.dataset.ready, undefined, { timeout: 40_000 });
    await page.waitForTimeout(150);
    if (errors.length) console.error(landscape, errors[0].slice(0, 2000));
    return await page.screenshot();
  } finally {
    await page.close();
  }
}

/** The average and the largest difference of any point, out of 255, and the share of points that differ by more than 3. */
const apart = (before, after) =>
  judge.evaluate(
    async (pictures) => {
      const [a, b] = await Promise.all(
        pictures.map(async (data) => {
          const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
          const context = new OffscreenCanvas(image.width, image.height).getContext("2d");
          context.drawImage(image, 0, 0);
          return context.getImageData(0, 0, image.width, image.height);
        }),
      );
      let [sum, most, far] = [0, 0, 0];
      for (let i = 0; i < a.data.length; i += 4) {
        let point = 0;
        for (let k = 0; k < 3; k++) {
          const difference = Math.abs(a.data[i + k] - b.data[i + k]);
          point = Math.max(point, difference);
          a.data[i + k] = Math.min(difference * 8, 255);
        }
        sum += point;
        most = Math.max(most, point);
        if (point > 3) far++;
      }
      const canvas = new OffscreenCanvas(a.width, a.height);
      canvas.getContext("2d").putImageData(a, 0, 0);
      const bytes = new Uint8Array(await (await canvas.convertToBlob()).arrayBuffer());
      let text = "";
      for (const byte of bytes) text += String.fromCharCode(byte);
      return { average: (sum * 4) / a.data.length, most, share: (far * 4) / a.data.length, picture: btoa(text) };
    },
    [before, after].map((picture) => picture.toString("base64")),
  );

const jobs = landscapes.flatMap((landscape) => Object.entries(WAYS).map(([name, way]) => ({ landscape, name, way })));
const lines = [];
await Promise.all(
  Array.from({ length: 3 }, async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const { landscape, name, way } = job;
      try {
        const [before, after] = [await shoot(servers[0].address, landscape, way), await shoot(servers[1].address, landscape, way)];
        const { average, most, share, picture } = await apart(before, after);
        lines.push(`${landscape.padEnd(18)} ${name.padEnd(6)} average ${average.toFixed(3)}  most ${String(most).padStart(3)}  more than 3 apart ${(share * 100).toFixed(3)} %`);
        if (share > 0.0001) {
          for (const [what, data] of [["before", before], ["after", after], ["difference", Buffer.from(picture, "base64")]]) writeFileSync(`${out}/${landscape}-${name}-${what}.png`, data);
        }
      } catch (error) {
        lines.push(`${landscape} ${name}: ${String(error).split("\n")[0]}`);
      }
    }
  }),
);
console.log(lines.sort().join("\n"));
await browser.close();
for (const { server } of servers) await server.close();
process.exit(0);
