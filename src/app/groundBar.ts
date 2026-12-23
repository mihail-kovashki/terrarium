import { MATERIALS, type Material } from "../materials";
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
    button.title = `${brush.hint} (${i + 1})`;
    button.addEventListener("click", () => choose(brush));
    group.append(button);
    return { brush, button };
  });

  const materials = document.querySelector<HTMLElement>("#materials")!;
  const swatches = MATERIALS.map((material) => {
    const button = document.createElement("button");
    const dot = document.createElement("span");
    button.type = "button";
    button.title = material.onlyPainted ? `${material.label} (it grows on the surface)` : material.label;
    dot.className = "swatch";
    dot.style.setProperty("--dark", material.dark);
    dot.style.setProperty("--light", material.light);
    button.append(dot, material.label);
    button.addEventListener("click", () => pick(material));
    materials.append(button);
    return { material, button };
  });
  const pick = (material: Material) => {
    tool.material = material;
    refresh();
  };

  const refresh = () => {
    bar.hidden = !tool.active;
    // The layers at the bottom of the jar stay in sight.
    raise(!tool.active ? 0 : tool.brush.material ? 64 : 34);
    for (const { brush, button } of buttons) button.setAttribute("aria-pressed", String(brush === tool.brush));
    materials.hidden = !tool.brush.material;
    for (const { material, button } of swatches) button.setAttribute("aria-pressed", String(material === tool.material));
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
  refresh();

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
