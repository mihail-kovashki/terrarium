/**
 * What a place on the web has to know to serve a frozen version right. It is
 * written into the folder in the words of the two hosts that were looked at,
 * and `npm run hosted` asks a finished address whether it does so.
 * docs/HOSTING.md has the steps.
 */
import { cp, readdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join } from "node:path";

/** Whether search engines may list the game. That is for the owner to say. */
export const SEARCHABLE = false;

/**
 * The addresses where the game was before it got the one it has now, such as "https://NAME.vercel.app". Only a page
 * there can hand over jars. An address stays in this list for good, because somebody may come back after a year.
 * @type {readonly string[]}
 */
export const MOVED_FROM = [];

/** What the build is told about them. `TERRARIUM_MOVED_FROM` is for trying a move out. */
export const movedFrom = () => (process.env.TERRARIUM_MOVED_FROM?.split(" ") ?? MOVED_FROM).map((address) => new URL(address).origin).join(" ");

const [HOUR, DAY] = [3_600, 86_400];

/** How long a browser may use each file without asking again. Everything that is not named here is asked for each time, and only fetched when it changed. */
export const KEEPS = [
  // Their names change with what is in them, so they could be kept for ever. But a host may say the same of a file that is
  // missing, and a browser that asks in the moment of an update would then remember for as long that there is none.
  { folder: "assets", seconds: HOUR },
  // An old picture beside a new game does no harm. An old model would, because things in a jar rest on it.
  ...["landscapes", "thumbs", "welcome"].map((folder) => ({ folder, seconds: DAY })),
];
const keep = (seconds) => `public, max-age=${seconds}`;
const HIDDEN = { key: "X-Robots-Tag", value: "noindex" };

/** For Cloudflare, which asks for each time what has no rule. */
export const cloudflareHeaders = () =>
  [...(SEARCHABLE ? [] : [{ path: "/*", ...HIDDEN }]), ...KEEPS.map(({ folder, seconds }) => ({ path: `/${folder}/*`, key: "Cache-Control", value: keep(seconds) }))]
    .map(({ path, key, value }) => `${path}\n  ${key}: ${value}\n`)
    .join("");

/** For Vercel, which does the same. Without a framework it serves the files as they are. */
export const vercelSettings = () => ({
  $schema: "https://openapi.vercel.sh/vercel.json",
  framework: null,
  headers: [
    ...(SEARCHABLE ? [] : [{ source: "/(.*)", headers: [HIDDEN] }]),
    ...KEEPS.map(({ folder, seconds }) => ({ source: `/${folder}/(.*)`, headers: [{ key: "Cache-Control", value: keep(seconds) }] })),
  ],
});

/** Of these names, the version that comes right before `name`, such as `friends-2` for `friends-3`. */
export function versionBefore(name, names) {
  const [, kind, number] = /^(.+)-(\d+)$/.exec(name);
  const numbers = names.flatMap((other) => {
    const found = /^(.+)-(\d+)$/.exec(other);
    return found?.[1] === kind && Number(found[2]) < Number(number) ? [Number(found[2])] : [];
  });
  return numbers.length > 0 ? `${kind}-${Math.max(...numbers)}` : undefined;
}

/**
 * Makes a built game ready to be put online. `before` is the folder of the
 * version that friends have until then: a page of it that is still open may
 * want one of its files, so those are kept beside the new ones.
 * Returns how many were kept.
 */
export async function prepareForHost(folder, before) {
  await writeFile(join(folder, "_headers"), cloudflareHeaders());
  await writeFile(join(folder, "vercel.json"), `${JSON.stringify(vercelSettings(), undefined, 2)}\n`);
  // Cloudflare would show this one to anybody.
  await writeFile(join(folder, ".assetsignore"), "vercel.json\n.assetsignore\n");
  if (!SEARCHABLE) {
    // Said in the pages as well, for a host that knows neither file.
    for (const page of (await readdir(folder)).filter((file) => file.endsWith(".html"))) {
      const text = await readFile(join(folder, page), "utf8");
      await writeFile(join(folder, page), text.replace("<head>", `<head>\n    <meta name="robots" content="noindex" />`));
    }
  }
  if (!before) return 0;
  const old = (await readdir(join(before, "assets"))).filter((file) => !existsSync(join(folder, "assets", file)));
  for (const file of old) await cp(join(before, "assets", file), join(folder, "assets", file));
  return old.length;
}
