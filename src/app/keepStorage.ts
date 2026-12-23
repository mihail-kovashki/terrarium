/**
 * Asks the browser not to clear the jar when it runs short of space. Chrome and
 * Safari decide by themselves and show nothing. Firefox asks the player, even
 * when the page has only just loaded.
 */
const asksThePlayer = (agent: string) => agent.includes("Firefox/");

let asked = false;

/** On every visit, because Chrome may agree later to what it refused at first. */
export function askToKeepQuietly(): void {
  if (!asksThePlayer(navigator.userAgent)) askToKeep();
}

/** For a moment when keeping the jar is on the player's mind. Asks once a visit. */
export function askToKeep(): void {
  if (asked || !navigator.storage?.persist) return;
  asked = true;
  void navigator.storage
    .persisted()
    .then((kept) => kept || navigator.storage.persist())
    .catch(() => {});
}
