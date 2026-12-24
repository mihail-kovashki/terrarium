import { MATERIALS } from "../materials";
import { SCATTERS } from "../scatters";
import { createMoreButton } from "./moreButton";
import { type Brush, type SoilTool } from "./soilTool";

/** The bar with the brushes, which shows only while the ground is being shaped. */
export function createGroundBar(tool: SoilTool, raise: (pixels: number) => void) {
  const bar = document.querySelector<HTMLElement>("#ground")!;
  const group = document.querySelector<HTMLElement>("#brushes")!;
  const size = document.querySelector<HTMLInputElement>("#brush-size")!;
  const strength = document.querySelector<HTMLInputElement>("#brush-strength")!;
  const strengthLabel = document.querySelector<HTMLElement>("#brush-strength-label")!;

  /** One button for each brush, or for several that are alike. */
  const places = [...new Set(tool.brushes.map((brush) => brush.within ?? brush.name))].map((name) => {
    const brushes = tool.brushes.filter((brush) => (brush.within ?? brush.name) === name);
    const [first] = brushes as [Brush];
    return { brushes, last: first, first, label: name === "flatten" ? "Flatten" : first.label };
  });
  const buttons = places.map((place, i) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = place.label;
    button.dataset.brush = place.brushes.length > 1 ? place.first.within! : place.first.name;
    button.classList.toggle("further", place.first.further ?? false);
    button.title = `${place.brushes.length > 1 && place.label === "Flatten" ? "Level the ground, lay a slope or cut terraces" : place.first.hint}${i < 9 ? ` (${i + 1})` : ""}`;
    button.addEventListener("click", () => choose(place.last));
    // Hand tools have the last numbers, but are the first to be seen.
    if (place.first.name === "spoon") group.prepend(button);
    else if (place.first.name === "rake") group.querySelector("[data-brush=spoon]")!.after(button);
    // Beside the other tools that are drawn over the ground, or first where there are none.
    else if (place.first.name === "path") {
      const beside = group.querySelector("[data-brush=rake]");
      if (beside) beside.after(button);
      else group.prepend(button);
    }
    else group.append(button);
    return { place, button };
  });

  /** A row of things to choose from, each with a dot in its colours. */
  const choices = <T extends { label: string }>(
    id: string,
    all: readonly T[],
    colors: (one: T) => { dark: string; light: string; hint?: string },
    now: () => T | undefined,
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
      const name = document.createElement("span");
      name.className = "name";
      name.textContent = one.label;
      button.setAttribute("aria-label", one.label);
      button.append(dot, name);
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
    () => (tool.brush.name === "sweep" ? undefined : tool.scatter),
    (scatter) => {
      tool.scatter = scatter;
      choose(tool.brushes.find(({ name }) => name === "strew")!);
    },
  );

  const flattening = document.querySelector<HTMLElement>("#flattening")!;
  const kinds = tool.brushes.filter(({ within }) => within === "flatten" || within === "scatter")
    .filter(({ name }) => name !== "strew")
    .map((brush) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = brush.label;
      button.dataset.brush = brush.name;
      button.title = brush.hint;
      button.addEventListener("click", () => choose(brush));
      (brush.within === "flatten" ? flattening : document.querySelector("#scatters")!).append(button);
      return { brush, button };
    });

  const refresh = () => {
    bar.hidden = !tool.active;
    // The layers at the bottom of the jar stay in sight.
    raise(!tool.active ? 0 : tool.brush.needs || tool.brush.within ? 64 : 34);
    for (const { place, button } of buttons) button.setAttribute("aria-pressed", String(place.brushes.includes(tool.brush)));
    for (const { brush, button } of kinds) button.setAttribute("aria-pressed", String(brush === tool.brush));
    flattening.hidden = tool.brush.within !== "flatten";
    showMaterials(tool.brush.needs === "material");
    showScatters(tool.brush.needs === "scatter");
    strengthLabel.hidden = !tool.brush.held;
    // The rake and a path are as wide as they are, so only the level of the water may be left there.
    size.parentElement!.hidden = (tool.brush.name === "rake" || tool.brush.name === "path");
    // A drag carries whatever is there, so the row says what the chosen material is for.
    bar.classList.toggle("spooning", tool.brush.name === "spoon");
    bar.classList.toggle("plain", (tool.brush.name === "rake" || tool.brush.name === "path"));
    size.value = String(tool.reach);
    strength.value = String(tool.strength);
  };
  const choose = (brush: Brush) => {
    tool.brush = brush;
    for (const place of places) if (place.brushes.includes(brush)) place.last = brush;
    refresh();
  };

  size.addEventListener("input", () => void (tool.reach = Number(size.value)));
  strength.addEventListener("input", () => void (tool.strength = Number(strength.value)));
  createMoreButton(document.querySelector<HTMLButtonElement>("#more-brushes")!, "terrarium.tools.ground", (open) => {
    bar.classList.toggle("all", open);
    // A brush that is no longer in sight should not go on being used.
    if (!open && tool.brush.further) tool.brush = tool.brushes[0]!;
    refresh();
  });

  return {
    refresh,
    /** Returns whether the key was one of ours. */
    key({ key }: KeyboardEvent): boolean {
      const place = places[Number(key) - 1];
      if (place) choose(place.last);
      else if (key === "[" || key === "]") {
        tool.reach *= key === "]" ? 1.15 : 1 / 1.15;
        refresh();
      } else return false;
      return true;
    },
  };
}
