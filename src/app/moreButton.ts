import { keep, readKept } from "./kept";

/**
 * A button that shows the tools fewer people look for. What the player chose is
 * remembered, so that whoever works with them always finds them open.
 */
export function createMoreButton(button: HTMLButtonElement, key: string, show: (open: boolean) => void): void {
  let open = readKept(key) === "open";
  const refresh = () => {
    button.setAttribute("aria-expanded", String(open));
    show(open);
  };
  button.addEventListener("click", () => {
    open = !open;
    keep(key, open ? "open" : "closed");
    refresh();
  });
  refresh();
}
