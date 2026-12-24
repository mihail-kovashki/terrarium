import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { afterEach, beforeEach, expect, it } from "vitest";
import { ask } from "../scripts/ask-host.mjs";
import { prepareForHost, versionBefore } from "../scripts/hosting.mjs";

let root;
let server;
beforeEach(() => void (root = mkdtempSync(join(tmpdir(), "terrarium-"))));
afterEach(async () => {
  await new Promise((done) => (server ? server.close(done) : done()));
  server = undefined;
  rmSync(root, { recursive: true });
});

/** A very small game. */
function build(name, script, page = "") {
  const folder = join(root, name);
  for (const part of ["assets", "models", "thumbs"]) mkdirSync(join(folder, part), { recursive: true });
  writeFileSync(join(folder, "index.html"), `<html><head>${page}</head></html>`);
  writeFileSync(join(folder, "assets", script), "play()");
  writeFileSync(join(folder, "models", "rock.glb"), name);
  writeFileSync(join(folder, "thumbs", "fern.webp"), name);
  return folder;
}

const TYPES = { html: "text/html", js: "text/javascript", webp: "image/webp", glb: "model/gltf-binary" };
/** Serves a folder as its settings for Vercel say, and `changed` lets a host do something else. */
async function serve(folder, changed = () => {}) {
  server = createServer((request, response) => {
    const path = new URL(request.url, "http://x").pathname;
    const file = join(folder, path === "/" ? "index.html" : path);
    const answer = { status: existsSync(file) ? 200 : 404, headers: { etag: '"1"', "content-encoding": "gzip", "content-type": TYPES[file.split(".").pop()] } };
    for (const { source, headers } of JSON.parse(readFileSync(join(folder, "vercel.json"), "utf8")).headers) {
      if (new RegExp(`^${source}$`).test(path)) for (const { key, value } of headers) answer.headers[key.toLowerCase()] = value;
    }
    if (request.headers["if-none-match"] === answer.headers.etag) answer.status = 304;
    let body = answer.status === 200 ? readFileSync(file) : Buffer.from("none");
    body = changed(path, answer) ?? body;
    response.writeHead(answer.status, answer.headers);
    response.end(request.method === "HEAD" || answer.status === 304 ? undefined : gzipSync(body));
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  return `http://127.0.0.1:${server.address().port}/`;
}
const wrong = async (folder, address) => (await ask(folder, address)).filter(({ fine }) => !fine).map(({ says }) => says);

it("finds the version before, by its number", () => {
  expect(versionBefore("friends-10", ["friends-9", "friends-2", "friends-11", "mend-9", ".DS_Store"])).toBe("friends-9");
  expect(versionBefore("friends-1", ["friends-2"])).toBeUndefined();
});

it("keeps what an open page of the versions before may want, and only that", async () => {
  const [first, second, third] = [build("friends-1", "main-a.js"), build("friends-2", "main-b.js"), build("friends-3", "main-c.js")];
  expect(await prepareForHost(first)).toBe(0);
  expect(await prepareForHost(second, first)).toBe(1);
  expect(await prepareForHost(third, second)).toBe(2);
  expect(readdirSync(join(third, "assets")).sort()).toEqual(["main-a.js", "main-b.js", "main-c.js"]);
  expect(readFileSync(join(third, "models", "rock.glb"), "utf8")).toBe("friends-3");
});

it("says that all is right where the settings are followed", async () => {
  const folder = build("friends-1", "main-a.js");
  await prepareForHost(folder);
  // Its picture has the full address, which is known only once it is served.
  const address = await serve(folder);
  writeFileSync(join(folder, "index.html"), `<html><head><meta property="og:image" content="${address}link.jpg"></head></html>`);
  expect(await wrong(folder, address)).toEqual([]);
});

it.each([
  ["a page to sign in", (_, answer) => void (answer.status = 401), "it opens for anybody, without signing in"],
  ["another version", (path) => (path === "/" ? "another" : undefined), "it is this version"],
  ["a missing model", (path, answer) => void (path.endsWith(".glb") && (answer.status = 404)), "all 4 files are there, also those that an open page of the version before may want"],
  ["a page in place of what is gone", (_, answer) => void (answer.status === 404 && (answer.status = 200)), "a file that is gone is reported as gone"],
  ["a gap that is remembered", (_, answer) => void (answer.status === 404 && (answer.headers["cache-control"] = "public, max-age=31536000, immutable")), "and that is not remembered for long"],
  ["models that are kept", (path, answer) => void (path.endsWith(".glb") && (answer.headers["cache-control"] = "max-age=600")), "browsers keep each file as long as they should, and no longer"],
  ["search engines that are let in", (_, answer) => void delete answer.headers["x-robots-tag"], "search engines are asked to leave it out"],
])("notices %s", async (_, changed, says) => {
  const folder = build("friends-1", "main-a.js");
  await prepareForHost(folder);
  expect(await wrong(folder, await serve(folder, changed))).toContain(says);
});

it("says so when nobody answers", async () => {
  const folder = build("friends-1", "main-a.js");
  expect(await wrong(folder, "http://127.0.0.1:1/")).toEqual(["somebody answers there"]);
});
