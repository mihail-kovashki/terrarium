/** Everything that speaks to the player by itself. A new one belongs here as well. */
const SPEAKING = ["#noticed:not([hidden])", "#unsaved:not(:empty)", "#copy-hint:not([hidden])", "#name-offer", "#print", "dialog[open]", ".jar[open]", ".time[open]"].join(", ");

/** Whether somebody has a gift before them, still wrapped or with the giver's words. That moment belongs to these two. */
export const isGiving = (): boolean => document.querySelector(".gift, .gift-note") !== null;

/** Whether nothing else asks for the player's eyes, so that only one line speaks at a time. */
export const isQuiet = (): boolean =>
  !document.hidden && !isGiving() && !document.querySelector(SPEAKING) && !document.body.matches(".photographing, .shelving, .watching, .wrapped, .remembering");
