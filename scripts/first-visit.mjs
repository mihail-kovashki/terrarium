// Times a first visit to the built game on Windows, where the browser takes long over every shader it meets for the
// first time. Later visits hide that, so each one here has a new browser profile, never the owner's own.
//
//   npm run build && npm run first-visit [chrome|edge] [folder of a build]
//
// It fails when the first picture takes too long, or when something halts the game after that.
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer, preview } from "vite";

/** In milliseconds. On the PC the first picture takes 3300 to 4400, and the longest halt is about 400. */
const LIMIT = { picture: 6000, halt: 600 };
/** Shorter pauses than this are not noted. */
const PAUSE = 45;
const SEED = 5001;
/** The second has a model with a shader of its own, and water. */
const PLANTED = ["forest", "frog-harbour"];

const [which = "chrome", folder = "dist"] = process.argv.slice(2);
const place = { chrome: "Google/Chrome/Application/chrome.exe", edge: "Microsoft/Edge/Application/msedge.exe" }[which];
const exe = [process.env.ProgramFiles, process.env["ProgramFiles(x86)"], process.env.LOCALAPPDATA]
  .flatMap((root) => (root && place ? [join(root, place)] : []))
  .find((path) => existsSync(path));
if (!exe) throw new Error(`There is no ${which} here. This is for Windows, with chrome or edge`);
if (!existsSync(join(folder, "index.html"))) throw new Error(`There is no build in ${folder}. Run npm run build first`);

const rest = (ms) => new Promise((done) => setTimeout(done, ms));

/** Runs in the page before the game. Notes when the first picture is there, and every pause between two frames. */
const WATCH = `(() => {
  const seen = (window.__seen = { pauses: [], shown: 0 });
  let last = 0, drawn = false;
  const frame = () => {
    const now = performance.now();
    if (last && now - last > ${PAUSE}) seen.pauses.push([last, now - last]);
    last = now;
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  const proto = WebGL2RenderingContext.prototype;
  for (const name of ["drawElements", "drawArrays", "drawElementsInstanced", "drawArraysInstanced"]) {
    const draw = proto[name];
    proto[name] = function (...all) {
      if (!drawn) requestAnimationFrame(() => requestAnimationFrame(() => (seen.shown = performance.now())));
      drawn = true;
      return draw.apply(this, all);
    };
  }
})();`;

async function open(url, script) {
  const profile = mkdtempSync(join(tmpdir(), "terrarium-visit-"));
  const child = spawn(
    exe,
    ["--headless=new", `--user-data-dir=${profile}`, "--remote-debugging-port=0", "--no-first-run", "--no-default-browser-check", "--window-size=1280,800", "about:blank"],
    { stdio: ["ignore", "ignore", "pipe"] },
  );
  const socket = await new Promise((done, fail) => {
    let text = "";
    child.stderr.on("data", (more) => {
      text += more;
      const found = /ws:\/\/\S+/.exec(text);
      if (found) done(found[0]);
    });
    child.once("error", fail);
    setTimeout(() => fail(new Error(`${which} did not start: ${text}`)), 20_000).unref();
  });
  const pages = await (await fetch(`http://${new URL(socket).host}/json`)).json();
  const line = new WebSocket(pages.find(({ type }) => type === "page").webSocketDebuggerUrl);
  await new Promise((done) => (line.onopen = done));
  const waiting = new Map();
  let count = 0;
  line.onmessage = ({ data }) => {
    const { id, result } = JSON.parse(data);
    waiting.get(id)?.(result);
    waiting.delete(id);
  };
  const send = (method, params = {}) =>
    new Promise((done) => {
      waiting.set(++count, done);
      line.send(JSON.stringify({ id: count, method, params }));
    });
  await send("Page.enable");
  await send("Page.addScriptToEvaluateOnNewDocument", { source: WATCH + script });
  await send("Page.navigate", { url });
  return {
    run: async (expression) => (await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }))?.result?.value,
    async close() {
      const gone = new Promise((done) => child.once("exit", done));
      void send("Browser.close");
      await Promise.race([gone, rest(5000)]);
      if (child.exitCode === null) child.kill();
      await rest(500);
      rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
    },
  };
}

const source = await createServer({ server: { middlewareMode: true, hmr: false, ws: false, watch: null }, appType: "custom", logLevel: "error", optimizeDeps: { noDiscovery: true } });
const { newJar } = await source.ssrLoadModule("/src/landscape.ts");
const { serialize } = await source.ssrLoadModule("/src/sim/save.ts");
/** As the game leaves it for itself when somebody chose a landscape. */
const chosen = (landscape) => `
  localStorage.setItem("terrarium.save", ${JSON.stringify(serialize(newJar(landscape, SEED, Date.now())))});
  sessionStorage.setItem("terrarium.toPlant", "${SEED}");`;
const visits = [["a new player", ""], ...PLANTED.map((name) => [name, chosen(name)])];
await source.close();

const site = await preview({ build: { outDir: folder }, preview: { port: 0, host: "127.0.0.1", open: false }, logLevel: "error" });
const { port } = site.httpServer.address();
let failed = false;
const say = (what, took, limit) => {
  const over = took > limit;
  failed ||= over;
  console.log(`  ${what.padEnd(34)} ${(took > 0 ? String(Math.round(took)) : `under ${PAUSE}`).padStart(8)} ms${over ? `  TOO LONG, the limit is ${limit}` : ""}`);
};
const longest = `Math.max(0, ...__seen.pauses.filter(([at, took]) => at + took > since).map(([, took]) => took))`;

for (const [name, script] of visits) {
  console.log(`${which}, ${name}`);
  const page = await open(`http://127.0.0.1:${port}/?try=together`, script);
  try {
    let shown = 0;
    for (const begun = Date.now(); !shown && Date.now() - begun < 90_000; await rest(100)) shown = await page.run("window.__seen?.shown");
    if (!shown) throw new Error("No picture came");
    say("first picture", shown, LIMIT.picture);
    await rest(7000);
    say("longest halt after it", await page.run(`(() => { const since = __seen.shown; return ${longest}; })()`), LIMIT.halt);
    if (name !== "forest") continue;
    const since = await page.run(`(() => {
      const water = document.querySelector("#water");
      water.value = 0.6;
      for (const type of ["input", "change"]) water.dispatchEvent(new Event(type, { bubbles: true }));
      return performance.now();
    })()`);
    await rest(7000);
    const level = await page.run(`JSON.parse(localStorage.getItem("terrarium.save")).water`);
    if (!(level > 0)) throw new Error("The water did not rise");
    say("longest halt at the first water", await page.run(`(() => { const since = ${since}; return ${longest}; })()`), LIMIT.halt);
  } finally {
    await page.close();
  }
}
await site.close();
process.exit(failed ? 1 : 0);
