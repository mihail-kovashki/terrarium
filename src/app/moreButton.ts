/**
 * A button that shows the tools fewer people look for. What the player chose is
 * remembered, so that whoever works with them always finds them open.
 */
export function createMoreButton(button: HTMLButtonElement, key: string, show: (open: boolean) => void): void {
  let open = false;
  try {
    open = window.localStorage.getItem(key) === "open";
  } catch {
    // Storage is blocked, so it starts closed each time.
  }
  const refresh = () => {
    button.setAttribute("aria-expanded", String(open));
    show(open);
  };
  button.addEventListener("click", () => {
    open = !open;
    try {
      window.localStorage.setItem(key, open ? "open" : "closed");
    } catch {
      // It still holds for this visit.
    }
    refresh();
  });
  refresh();
}
