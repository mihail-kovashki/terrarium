import { MATERIALS } from "../materials";
import { WAYS, type LayerTool } from "./layerTool";

/** What a real terrarium is filled with, from the bottom up, and then sand in every colour. */
const OFFERED = ["gravel", "charcoal", "moss", "soil", "sand", "white-sand"];

/** The bar for pouring layers, which shows only while the tool is in hand. */
export function createLayerBar(tool: LayerTool, raise: (pixels: number) => void) {
  const bar = document.querySelector<HTMLElement>("#layers")!;
  const size = document.querySelector<HTMLInputElement>("#pour-size")!;
  const button = (into: string, label: string, title: string, press: () => void) => {
    const made = document.createElement("button");
    made.type = "button";
    made.title = title;
    made.append(label);
    made.addEventListener("click", () => {
      press();
      refresh();
    });
    document.querySelector(into)!.append(made);
    return made;
  };
  const materials = [...OFFERED.map((name) => MATERIALS.find((one) => one.name === name)!), ...MATERIALS.filter(({ forLayers }) => forLayers)].map((material) => {
    const { label, dark, light, onlyPainted } = material;
    const made = button("#layer-materials", label, onlyPainted ? `${label}, as a thin sheet` : label, () => void (tool.material = material));
    const dot = document.createElement("span");
    dot.className = "swatch";
    dot.style.setProperty("--dark", dark);
    dot.style.setProperty("--light", light);
    // Only the chosen one shows its name, or there would be two rows of them.
    const name = document.createElement("span");
    name.className = "name";
    name.textContent = label;
    made.setAttribute("aria-label", label);
    made.replaceChildren(dot, name);
    return { material, made };
  });
  const ways = WAYS.map((way) => ({ way, made: button("#layer-ways", way.label, way.hint, () => void (tool.way = way)) }));
  button("#layer-ways", "Dig all out", "Take out the ground, for a new start from the bottom. Undo brings it back", tool.empty);
  size.addEventListener("input", () => void (tool.reach = Number(size.value)));

  function refresh() {
    bar.hidden = !tool.active;
    if (tool.active) raise(90);
    const pours = tool.way.name !== "stick";
    for (const { material, made } of materials) made.setAttribute("aria-pressed", String(pours && material === tool.material));
    for (const { way, made } of ways) made.setAttribute("aria-pressed", String(way === tool.way));
    document.querySelector<HTMLElement>("#pour-size-label")!.hidden = tool.way.name !== "here";
    size.value = String(tool.reach);
  }
  return { refresh };
}
