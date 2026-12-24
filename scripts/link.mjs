/**
 * What a chat shows for a link to the game: a sentence, and a picture where one can be found.
 *
 * A chat only fetches a picture from a full address, which nobody knows until the
 * game has a place. So the build is told: `TERRARIUM_ADDRESS=https://… npm run build`,
 * or `npm run freeze -- friends-1 https://…`. Without it there is the sentence alone.
 *
 * The page gives no address of its own (`og:url`), because a chat could then
 * link there and drop the jar that a gift's link carries.
 */
/** Taken from /picture.html?landscape=mossy-forest&whole on the dev server, in a window of this size. */
const PICTURE = { file: "link.jpg", width: 1200, height: 630, shows: "A small forest in a glass jar" };

/** @param {string | undefined} address where the game will stand */
export function linkTags(address) {
  if (!address) return [];
  const place = new URL(address);
  if (!/^https?:$/.test(place.protocol)) throw new Error(`${address} is not an address of a page`);
  // Its files are beside the page, whether or not the address ends in a slash.
  if (!/\/$|\.html$/.test(place.pathname)) place.pathname += "/";
  place.search = place.hash = "";
  const meta = (property, content) => ({ tag: "meta", attrs: { property, content: String(content) }, injectTo: /** @type {const} */ ("head") });
  return [
    meta("og:image", new URL(PICTURE.file, place).href),
    meta("og:image:width", PICTURE.width),
    meta("og:image:height", PICTURE.height),
    meta("og:image:alt", PICTURE.shows),
    { tag: "meta", attrs: { name: "twitter:card", content: "summary_large_image" }, injectTo: /** @type {const} */ ("head") },
  ];
}

/** @returns {import("vite").Plugin} */
export const linkPicture = (address = process.env.TERRARIUM_ADDRESS) => ({
  name: "link-picture",
  transformIndexHtml: (_, { filename }) => (filename.endsWith("index.html") ? linkTags(address) : []),
});
