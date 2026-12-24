/**
 * Measures how long the game takes to draw a full jar, on the computer it runs on.
 *
 *   npm run measure                                    this checkout, the three heaviest landscapes
 *   npm run measure -- --builds=../terrarium-main,.    several checkouts, drawn turn by turn
 *   npm run measure -- forest --views=usual,near       other landscapes and views
 *   npm run measure -- --parts                         what each part of the picture costs
 *
 * Every build gets the same jar of 30 grown things in a browser profile of its own, with all
 * experiments on. Frames are asked for one by one, and each waits for the graphics card.
 * One number alone says little, because the computer is busy with other things too.
 */
import { writeFileSync } from "node:fs";
import { loadavg } from "node:os";
import { resolve } from "node:path";
import { createServer } from "vite";
import { findPlaywright } from "./playwright.mjs";

const args = process.argv.slice(2);
const value = (name, otherwise) => args.find((arg) => arg.startsWith(`--${name}=`))?.split("=").slice(1).join("=") ?? otherwise;
const chosen = args.filter((arg) => !arg.startsWith("--"));
const landscapes = chosen.length ? chosen : ["hot-spring", "kelp-forest", "fog-forest"];
const builds = value("builds", ".").split(",");
const views = value("views", "usual,near").split(",");
const rounds = Number(value("rounds", 8));
const frames = Number(value("frames", 24));
const search = value("search", "?try=together");
const vessel = value("vessel");
const parts = args.includes("--parts");
const [width, height, density] = value("size", "1512x982x2").split("x").map(Number);

/** From the usual place, close up, and as near as it gets to the ground at the glass. */
const VIEWS = {
  usual: {},
  close: { distance: 3, polar: 1.2, at: { x: 0, y: 0.75, z: 0 } },
  near: { distance: 1.5, polar: 1.15, at: { x: 0, y: 0.6, z: 0.3 } },
};

const { chromium } = findPlaywright();
const browser = await chromium.launch({
  args: process.platform === "darwin" ? ["--use-angle=metal", "--enable-gpu"] : ["--ignore-gpu-blocklist"],
});

/** Plants a full jar with the game's own code, and gives back its save. */
async function jarOf(page, address, landscape, view) {
  await page.route("**/blank", (route) => route.fulfill({ contentType: "text/html", body: "<!doctype html><canvas></canvas>" }));
  await page.goto(`${address}/blank`);
  return page.evaluate(
    async ([landscape, vessel, view]) => {
      const [{ newJar }, { VESSELS }, { offers }, { pictured, plantAsPictured }, { ItemsView }, { nextItem, placeItem, isPlant }, { MATURE_MS }, { serialize }] = await Promise.all(
        ["landscape", "sim/vessels", "app/offers", "app/planting", "render/items", "sim/items", "sim/growth", "sim/save"].map((file) => import(`/src/${file}.ts`)),
      );
      const state = newJar(landscape, 7, Date.now(), vessel ? VESSELS.get(vessel) : undefined);
      const items = new ItemsView(state);
      const picture = pictured(landscape);
      await picture.load();
      plantAsPictured(state, items, picture, 1);
      const plants = offers(landscape).first.filter(({ kind }) => isPlant(kind));
      for (let i = 0; state.items.length < 30; i++) {
        const { kind, models } = plants[i % plants.length];
        const item = nextItem(state, kind, undefined, models);
        item.age = MATURE_MS;
        Object.assign(item, items.placeAnywhere(item));
        placeItem(state, item);
        items.sync(state);
      }
      state.view = { ...state.view, ...view };
      return serialize(state);
    },
    [landscape, vessel, view],
  );
}

/** Opens a build with a jar, and holds its clock. */
async function open(address, save) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: density });
  const page = await context.newPage();
  page.on("pageerror", (error) => console.error(String(error)));
  await page.addInitScript((save) => {
    localStorage.setItem("terrarium.save", save);
    let waiting = [];
    window.requestAnimationFrame = (run) => waiting.push(run);
    let now = 0;
    window.runFrame = (milliseconds) => {
      now = Math.max(now + milliseconds, performance.now());
      const due = waiting;
      waiting = [];
      for (const run of due) run(now);
    };
  }, save);
  await page.goto(address + "/" + search);
  await page.waitForFunction(() => window.terrarium, undefined, { polling: 100, timeout: 60_000 });
  await page.waitForLoadState("networkidle");
  await page.evaluate(async () => {
    const { renderer } = window.terrarium;
    const gl = renderer.getContext();
    const pixel = new Uint8Array(4);
    window.finish = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
    // Everything settles, and what loads later arrives.
    for (let i = 0; i < 200; i++) {
      window.runFrame(34);
      if (i % 10 === 0) await new Promise((done) => setTimeout(done, 20));
    }
    window.finish();
  });
  return { context, page };
}

/**
 * Some frames of the game as it is, turning or with only the wind in it: how long the graphics card
 * worked by its own clock, how long our code took, and the whole until the picture was there.
 */
const time = (page, turning) =>
  page.evaluate(
    async ([frames, turning]) => {
      const { renderer, orbit } = window.terrarium;
      const gl = renderer.getContext();
      const timer = gl.getExtension("EXT_disjoint_timer_query_webgl2");
      orbit.controls.autoRotate = turning;
      orbit.controls.autoRotateSpeed = 4;
      const [code, whole, asked] = [[], [], []];
      // The first ones only bring the card up to speed.
      for (let i = -10; i < frames; i++) {
        const query = gl.createQuery();
        const before = performance.now();
        gl.beginQuery(timer.TIME_ELAPSED_EXT, query);
        window.runFrame(turning ? 17 : 100);
        gl.endQuery(timer.TIME_ELAPSED_EXT);
        const sent = performance.now();
        window.finish();
        if (i < 0) continue;
        code.push(sent - before);
        whole.push(performance.now() - before);
        asked.push(query);
      }
      orbit.controls.autoRotate = false;
      while (!gl.getQueryParameter(asked.at(-1), gl.QUERY_RESULT_AVAILABLE)) await new Promise((done) => setTimeout(done, 1));
      return { card: asked.map((query) => gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6), code, whole };
    },
    [frames, turning],
  );

/** What a frame takes with and without each part, by the graphics card's own clock. */
const without = (page) =>
  page.evaluate(
    async ([rounds, frames]) => {
      const { renderer, scene, orbit } = window.terrarium;
      const gl = renderer.getContext();
      const timer = gl.getExtension("EXT_disjoint_timer_query_webgl2");
      const all = [];
      scene.traverse((thing) => all.push(thing));
      const meshes = all.filter((thing) => thing.isMesh || thing.isPoints);
      const nameOf = (mesh) => {
        const key = String(mesh.material.customProgramCacheKey?.() ?? "");
        const program = mesh.material.fragmentShader ?? "";
        if (mesh.geometry.getAttribute("surface")) return "ground";
        if (key.startsWith("glass")) return "glass";
        if (key.startsWith("water")) return "water";
        if (program.includes("mistColor")) return "mist";
        if (key.includes("shaded foot")) return "things";
        if (!mesh.castShadow && !mesh.receiveShadow && !mesh.isPoints && mesh.renderOrder <= 0) return "sky and table";
        if (mesh.material.isShadowMaterial) return "sky and table";
        return "others";
      };
      const groups = new Map();
      for (const mesh of meshes) {
        const name = nameOf(mesh);
        groups.set(name, [...(groups.get(name) ?? []), mesh]);
      }
      const hide = (some) => {
        const shown = some.map(({ layers }) => layers.mask);
        for (const { layers } of some) layers.mask = 0;
        return () => some.forEach(({ layers }, i) => (layers.mask = shown[i]));
      };
      const plain = (some) => {
        const own = some.map(({ material }) => material);
        const simple = own[0].clone();
        simple.onBeforeCompile = () => {};
        simple.customProgramCacheKey = () => "plain";
        for (const mesh of some) mesh.material = simple;
        return () => some.forEach((mesh, i) => (mesh.material = own[i]));
      };
      const { MeshBasicMaterial } = await import("/@id/three");
      const flat = (some) => {
        const own = some.map(({ material }) => material);
        some.forEach((mesh, i) => {
          const { side, transparent, depthWrite, depthTest } = own[i];
          mesh.material = new MeshBasicMaterial({ side, transparent, depthWrite, depthTest, opacity: 0.1 });
        });
        return () => some.forEach((mesh, i) => (mesh.material = own[i]));
      };
      const real = performance.now.bind(performance);
      let clock = 0;
      performance.now = () => clock;
      const still = () => {
        renderer.shadowMap.autoUpdate = false;
        return () => (renderer.shadowMap.autoUpdate = true);
      };
      const ways = {
        everything: () => () => {},
        ...Object.fromEntries([...groups].map(([name, some]) => [name, () => hide(some)])),
        "the ground's own pattern": () => plain(groups.get("ground")),
        "the things' own pattern": () => plain(groups.get("things")),
        "glass in one flat colour": () => flat(groups.get("glass")),
        "ground in one flat colour": () => flat(groups.get("ground")),
        "things in one flat colour": () => flat(groups.get("things")),
        "shadows drawn again": still,
        "+ mirror in the water": () => () => {},
        // Last, because the card slows down when it has little to do, and the next one would pay for that.
        "nothing at all": () => hide(meshes),
      };
      renderer.render(scene, orbit.camera);
      const { calls, triangles } = renderer.info.render;
      /** Keeps the card busy until it runs at full speed again. */
      const warm = () => {
        for (let i = 0; i < 12; i++) renderer.render(scene, orbit.camera);
        window.finish();
      };
      const taken = Object.fromEntries(Object.keys(ways).map((name) => [name, []]));
      const draw = async (count, mirrored) => {
        const asked = [];
        for (let i = 0; i < count + 1; i++) {
          // A mirror is drawn again only once some time has gone by.
          if (mirrored) clock += 1000;
          const query = gl.createQuery();
          gl.beginQuery(timer.TIME_ELAPSED_EXT, query);
          renderer.render(scene, orbit.camera);
          gl.endQuery(timer.TIME_ELAPSED_EXT);
          window.finish();
          if (i >= 1) asked.push(query);
        }
        // The card's own answers come a moment later.
        while (!gl.getQueryParameter(asked.at(-1), gl.QUERY_RESULT_AVAILABLE)) await new Promise((done) => setTimeout(done, 1));
        const times = asked.map((query) => gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6);
        for (const query of asked) gl.deleteQuery(query);
        return times.sort((a, b) => a - b)[times.length >> 1];
      };
      const saved = Object.fromEntries(Object.keys(ways).map((name) => [name, []]));
      for (let round = 0; round < rounds + 1; round++) {
        warm();
        // Each is held against the whole picture just before and after it, because the card's speed drifts.
        let before = await draw(frames / 4);
        for (const [name, set] of Object.entries(ways)) {
          const back = set();
          const time = await draw(frames / 4, name.startsWith("+"));
          back();
          const after = await draw(frames / 4);
          if (round > 0) {
            taken[name].push(time);
            saved[name].push((before + after) / 2 - time);
          }
          before = after;
        }
      }
      performance.now = real;
      return { taken, saved, calls, triangles, things: meshes.length, sizes: Object.fromEntries([...groups].map(([name, some]) => [name, some.length])) };
    },
    [rounds, frames],
  );

const median = (list) => [...list].sort((a, b) => a - b)[list.length >> 1];
const at = (list, part) => [...list].sort((a, b) => a - b)[Math.floor((list.length - 1) * part)];
const load = () => loadavg()[0].toFixed(1);

const servers = [];
for (const build of builds) {
  const server = await createServer({ root: resolve(build), configFile: resolve(build, "vite.config.js"), server: { port: 0, open: false, hmr: false, watch: null }, logLevel: "error" });
  await server.listen();
  servers.push({ build, server, address: `http://localhost:${server.httpServer.address().port}` });
}

for (const landscape of landscapes) {
  for (const view of views) {
    const planter = await browser.newPage();
    const save = await jarOf(planter, servers[0].address, landscape, VIEWS[view]);
    await planter.close();
    const pages = [];
    for (const { build, address } of servers) pages.push({ build, ...(await open(address, save)) });
    if (value("shots")) for (const [i, { page }] of pages.entries()) await page.evaluate(() => { window.runFrame(1100); return window.terrarium.renderer.domElement.toDataURL("image/jpeg", 0.8); }).then((url) => writeFileSync(`${value("shots")}/${landscape}-${view}-${i}.jpg`, Buffer.from(url.split(",")[1], "base64")));
    if (parts) {
      const { taken, saved, calls, triangles, sizes } = await without(pages[0].page);
      const all = taken.everything;
      console.log(`\n${landscape}, ${view}: ${median(all).toFixed(2)} ms, ${calls} draws, ${Math.round(triangles / 1000)}k triangles, load ${load()}, ${JSON.stringify(sizes)}`);
      for (const [name, times] of Object.entries(taken)) {
        if (name === "everything") continue;
        const less = median(saved[name]) * (name.startsWith("+") ? -1 : 1);
        console.log(`  ${name.padEnd(28)} ${name === "nothing at all" ? `leaves ${median(times).toFixed(2)}` : less.toFixed(2)}`);
      }
    } else {
      for (const turning of [true, false]) {
        const taken = pages.map(() => ({ card: [], code: [], whole: [], middles: [] }));
        const before = load();
        for (let round = 0; round < rounds; round++) {
          for (let i = 0; i < pages.length; i++) {
            const which = (i + round) % pages.length;
            const some = await time(pages[which].page, turning);
            for (const kind of ["card", "code", "whole"]) taken[which][kind].push(...some[kind]);
            taken[which].middles.push(median(some.card));
          }
        }
        console.log(`\n${landscape}, ${view}, ${turning ? "turning" : "only the wind"} (load ${before} to ${load()})`);
        pages.forEach(({ build }, i) => {
          const { card, code, whole, middles } = taken[i];
          const less = i ? `  ${median(taken[0].middles.map((first, k) => first / middles[k])).toFixed(2)} times as fast` : "";
          console.log(`  ${build.padEnd(24)} card ${median(card).toFixed(2)} (${at(card, 0.1).toFixed(2)} to ${at(card, 0.9).toFixed(2)})  our code ${median(code).toFixed(1)}  whole ${median(whole).toFixed(1)}${less}`);
        });
      }
    }
    for (const { context } of pages) await context.close();
  }
}
await browser.close();
for (const { server } of servers) await server.close();
process.exit(0);
