import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { KEEPS, SEARCHABLE } from "./hosting.mjs";

/** For the hosts themselves, and not for players. */
const NOT_SERVED = new Set(["_headers", "vercel.json", ".assetsignore"]);
/** So many files are asked for at once. */
const TOGETHER = 12;
const TYPES = { html: "text/html", js: "javascript", css: "text/css", webp: "image/webp", png: "image/png", jpg: "image/jpeg", svg: "image/svg", mp3: "audio/" };
const ending = (file) => file.split(".").pop();

/**
 * Whether the folder of a frozen version is served right at an address. Each
 * answer has what was asked, whether it is so, and what is wrong otherwise.
 * @returns {Promise<{ says: string; fine: boolean; why?: string }[]>}
 */
export async function ask(folder, address) {
  const answers = [];
  const say = (says, wrong) => void answers.push({ says, fine: wrong.length === 0, why: wrong.slice(0, 3).join("\n       ") + (wrong.length > 3 ? `\n       and ${wrong.length - 3} more` : "") });

  const place = new URL(address);
  place.search = place.hash = "";
  if (!place.pathname.endsWith("/")) place.pathname += "/";
  const at = (file) => new URL(file, place);
  // Each file is asked for as if for the first time.
  const get = (url, options) => fetch(url, { signal: AbortSignal.timeout(60_000), ...options });

  let page;
  try {
    page = await get(place);
  } catch (error) {
    say("somebody answers there", [`${place} can't be reached: ${error.cause?.message ?? error.message}`]);
    return answers;
  }
  const html = Buffer.from(await page.arrayBuffer());
  say("it opens for anybody, without signing in", page.status === 200 ? [] : [`${place} answers ${page.status}`]);
  say("it stays at this address, which the jars are kept for", new URL(page.url).origin === place.origin ? [] : [`It leads to ${new URL(page.url).origin}. Jars would be kept there, so give friends that one, or end the detour`]);
  const near = ["localhost", "127.0.0.1"].includes(place.hostname);
  say("it is a safe connection", place.protocol === "https:" || near ? [] : ["Take the address that begins with https"]);
  const isIt = html.equals(await readFile(join(folder, "index.html")));
  say("it is this version", isIt ? [] : ["The page is another one than in the folder"]);
  // Asking for hundreds of files of something else says nothing.
  if (!isIt) return answers;

  const files = (await readdir(folder, { recursive: true, withFileTypes: true }))
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath ?? entry.path, entry.name).slice(join(folder).length + 1).replaceAll("\\", "/"))
    .filter((file) => !NOT_SERVED.has(file));
  const [missing, kinds, keeping, listed] = [[], [], [], []];
  const left = [...files];
  const next = async () => {
    for (let file = left.pop(); file; file = left.pop()) {
      let answer;
      let same = true;
      try {
        // What the game is made of is compared to the last byte. For a model or a picture it is enough that it is there.
        const whole = file.startsWith("assets/");
        answer = await get(at(file), { method: whole ? "GET" : "HEAD" });
        if (whole) same = Buffer.from(await answer.arrayBuffer()).equals(await readFile(join(folder, file)));
      } catch (error) {
        missing.push(`${file}: ${error.message}`);
        continue;
      }
      if (answer.status !== 200 || !same) {
        missing.push(`${file} ${same || answer.status !== 200 ? `answers ${answer.status}` : "is not as in the folder"}`);
        continue;
      }
      const type = answer.headers.get("content-type") ?? "";
      const wanted = TYPES[ending(file)];
      if (wanted ? !type.includes(wanted) : type.includes("text/html")) kinds.push(`${file} comes as ${type || "nothing in particular"}`);
      const seconds = keptFor(answer.headers.get("cache-control"));
      const most = KEEPS.find((rule) => file.startsWith(`${rule.folder}/`))?.seconds ?? 0;
      if (seconds > most) keeping.push(`${file} is kept for ${seconds} seconds, and ${most} is the most`);
      if (file.startsWith("assets/") && seconds < most) keeping.push(`${file} is asked for again after ${seconds} seconds, though ${most} would do`);
      if (!SEARCHABLE && !/noindex/.test(answer.headers.get("x-robots-tag") ?? "")) listed.push(`${file} doesn't say noindex`);
    }
  };
  await Promise.all(Array.from({ length: TOGETHER }, next));
  say(`all ${files.length} files are there, also those that an open page of the version before may want`, missing);
  say("browsers are told what each file is", kinds);
  say("browsers keep each file as long as they should, and no longer", keeping);
  if (!SEARCHABLE) say("search engines are asked to leave it out", listed);

  const mark = page.headers.get("etag");
  const again = mark && (await get(place, { headers: { "if-none-match": mark } }));
  say("a page that did not change is not sent again", again?.status === 304 ? [] : [mark ? `It answers ${again.status}` : "The page has no ETag"]);

  const script = files.find((file) => file.startsWith("assets/") && ending(file) === "js");
  const packed = script && (await get(at(script), { headers: { "accept-encoding": "br, gzip" } })).headers.get("content-encoding");
  say("the game comes packed small", !script || packed ? [] : [`${script} comes as it is, so a first visit loads about three times as much`]);

  // A game that finds a page in place of a missing file doesn't notice that it is missing.
  const gone = await get(at("assets/is-not-there.js"));
  say("a file that is gone is reported as gone", gone.status === 404 ? [] : [`It answers ${gone.status}`]);
  const long = KEEPS.find(({ folder: name }) => name === "assets").seconds;
  say("and that is not remembered for long", keptFor(gone.headers.get("cache-control")) <= long ? [] : ["A browser that asks in the moment of an update would miss that file for as long"]);

  const picture = /property="og:image" content="([^"]+)"/.exec(html.toString())?.[1];
  const right = picture === at("link.jpg").href;
  say("a link in a chat shows its picture", right ? [] : [picture ? `The page names ${picture}` : "The version was frozen without an address", `Freeze the next one with ${place.href}`]);
  return answers;
}

/** For how many seconds a browser may use something without asking. */
function keptFor(value) {
  if (!value || /no-cache|no-store/.test(value)) return 0;
  return Number(/(?:^|[\s,])max-age=(\d+)/.exec(value)?.[1] ?? 0);
}
