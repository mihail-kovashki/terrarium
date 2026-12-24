/** Everything that speaks to the player by itself. A new one belongs here as well. */
const SPEAKING = ["#noticed:not([hidden])", "#unsaved:not(:empty)", "#copy-hint:not([hidden])", "#name-offer", "dialog[open]", ".jar[open]", ".time[open]"].join(", ");
/** What a tool in hand needs to know. It stands where the lines appear. */
const OPTIONS = "#ground, #layers, #misting, #handles";

/** Whether nothing else asks for the player's eyes, so that only one line speaks at a time. */
export const isQuiet = (): boolean =>
  !document.hidden && !document.querySelector(SPEAKING) && ![...document.querySelectorAll<HTMLElement>(OPTIONS)].some((one) => one.checkVisibility()) && !document.body.matches(".photographing, .shelving, .watching, .wrapped, .remembering");
