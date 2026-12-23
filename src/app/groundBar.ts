import { MATERIALS } from "../materials";
import { SCATTERS } from "../scatters";
import { createMoreButton } from "./moreButton";
import { BRUSHES, type SoilTool } from "./soilTool";

/** The bar with the brushes, which shows only while the ground is being shaped. */
export function createGroundBar(tool: SoilTool, raise: (pixels: number) => void) {
  const bar = document.querySelector<HTMLElement>("#ground")!;
  const group = document.querySelector<HTMLElement>("#brushes")!;
  const size = document.querySelector<HTMLInputElement>("#brush-size")!;
  const strength = document.querySelector<HTMLInputElement>("#brush-strength")!;
  const strengthLabel = document.querySelector<HTMLElement>("#brush-strength-label")!;

  const buttons = BRUSHES.map((brush, i) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = brush.label;
    button.classList.toggle("further", brush.further ?? false);
    button.title = `${brush.hint}${i < 9 ? ` (${i + 1})` : ""}`;
    button.addEventListener("click", () => choose(brush));
    group.append(button);
    return { brush, button };
  });

  /** A row of things to choose from, each with a dot in its colours. */
  const choices = <T extends { label: string }>(
    id: string,
    all: readonly T[],
    colors: (one: T) => { dark: string; light: string; hint?: string },
    now: () => T,
    pick: (one: T) => void,
  ) => {
    const row = document.querySelector<HTMLElement>(id)!;
    const buttons = all.map((one) => {
      const button = document.createElement("button");
      const dot = document.createElement("span");
      const { dark, light, hint } = colors(one);
      button.type = "button";
      button.title = hint ?? one.label;
      dot.className = "swatch";
      dot.style.setProperty("--dark", dark);
      dot.style.setProperty("--light", light);
      button.append(dot, one.label);
      button.addEventListener("click", () => {
        pick(one);
        refresh();
      });
      row.append(button);
      return { one, button };
    });
    return (shown: boolean) => {
      row.hidden = !shown;
      for (const { one, button } of buttons) button.setAttribute("aria-pressed", String(one === now()));
    };
  };
  const showMaterials = choices(
    "#materials",
    MATERIALS.filter(({ forLayers }) => !forLayers),
    ({ dark, light, label, onlyPainted }) => ({ dark, light, hint: onlyPainted ? `${label} (it grows on the surface)` : label }),
    () => tool.material,
    (material) => void (tool.material = material),
  );
  const showScatters = choices(
    "#scatters",
    SCATTERS,
    ({ shades }) => ({ dark: shades[2]!, light: shades[1]! }),
    () => tool.scatter,
    (scatter) => void (tool.scatter = scatter),
  );

  const refresh = () => {
    bar.hidden = !tool.active;
    // The layers at the bottom of the jar stay in sight.
    raise(!tool.active ? 0 : tool.brush.needs ? 64 : 34);
    for (const { brush, button } of buttons) button.setAttribute("aria-pressed", String(brush === tool.brush));
    showMaterials(tool.brush.needs === "material");
    showScatters(tool.brush.needs === "scatter");
    strengthLabel.hidden = !tool.brush.held;
    size.value = String(tool.reach);
    strength.value = String(tool.strength);
  };
  const choose = (brush: (typeof BRUSHES)[number]) => {
    tool.brush = brush;
    refresh();
  };

  size.addEventListener("input", () => void (tool.reach = Number(size.value)));
  strength.addEventListener("input", () => void (tool.strength = Number(strength.value)));
  createMoreButton(document.querySelector<HTMLButtonElement>("#more-brushes")!, "terrarium.tools.ground", (open) => {
    bar.classList.toggle("all", open);
    // A brush that is no longer in sight should not go on being used.
    if (!open && tool.brush.further) tool.brush = BRUSHES[0]!;
    refresh();
  });

  return {
    refresh,
    /** Returns whether the key was one of ours. */
    key({ key }: KeyboardEvent): boolean {
      const brush = BRUSHES[Number(key) - 1];
      if (brush) choose(brush);
      else if (key === "[" || key === "]") {
        tool.reach *= key === "]" ? 1.15 : 1 / 1.15;
        refresh();
      } else return false;
      return true;
    },
  };
}
