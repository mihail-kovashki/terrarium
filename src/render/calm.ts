/** Whether the player asked their computer for less movement. It can change while the page is open. */
export const askCalm = (): MediaQueryList => window.matchMedia("(prefers-reduced-motion: reduce)");
