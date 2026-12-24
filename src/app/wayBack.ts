import { isSafari } from "./copyHint";

/** Chats and the like that open a link inside themselves. What is kept there is not in the browser of the same phone. */
const IN_APP = /FBAN|FBAV|FB_IAB|Instagram|Android.*; wv\)|(iPhone|iPad|iPod)(?!.*Safari\/)/;

/** Where the page is open. An iPhone tells the home screen apart from everything else. */
export type Place = "app" | "home" | "safari" | "browser";

export function placeOf(agent: string, fromHomeScreen: boolean): Place {
  // From the home screen an iPhone leaves out the word Safari as well, so this comes first.
  if (fromHomeScreen) return "home";
  if (IN_APP.test(agent)) return "app";
  return isSafari(agent) ? "safari" : "browser";
}

/** How to come back. The jar is kept in one place only, and each of them has its own catch. */
const HOW: Record<Place, string> = {
  app: "It stays in this app, so open the link here again.",
  home: "If you planted one in Safari too, it’s still there.",
  safari: "Safari keeps it for a week between visits, a copy from Settings for good.",
  browser: "Open this page again in this browser, and it’s here.",
};

export const wayBack = (place: Place): string => `Your jar grows while you’re away. ${HOW[place]}`;

/** Only iPhones and iPads know `standalone`. Elsewhere the home screen and the browser share their jars. */
export const placeHere = (): Place => placeOf(navigator.userAgent, "standalone" in navigator && navigator.standalone === true);
