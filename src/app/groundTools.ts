import type { createGroundBar } from "./groundBar";
import type { createLayerBar } from "./layerBar";
import type { LayerTool } from "./layerTool";
import type { Mister } from "./mister";
import type { SoilTool } from "./soilTool";

interface Options {
  soil: SoilTool;
  soilBar: ReturnType<typeof createGroundBar>;
  /** Only with the experiment "layers". */
  layers?: { tool: LayerTool; bar: ReturnType<typeof createLayerBar>; opening(): void } | undefined;
  /** Only with the experiment "dew". */
  mister?: Mister | undefined;
  /** Ends whatever is being dragged, with any tool. */
  settle(): void;
  /** Puts down whatever else is in hand. */
  letGo(): void;
  changed(): void;
}

/** A tool as the pointer sees it. */
type Held = Pick<SoilTool, "press" | "move" | "release">;

export type GroundTools = ReturnType<typeof createGroundTools>;

/**
 * The brushes, the layers and the mister, which share one button. At most one
 * of them is in hand, and which of them is meant shows on top of the open bar.
 */
export function createGroundTools({ soil, soilBar, layers, mister, settle, letGo, changed }: Options) {
  const find = <T extends HTMLElement>(id: string) => document.querySelector<T>(`#${id}`)!;
  const [button, soilButton, layersButton, mistButton] = [find("shape"), find("shape-ground"), find("pour-layers"), find("mist")];
  const [kinds, misting] = [find("ground-kinds"), find("misting")];
  layersButton.hidden = !layers;
  mistButton.hidden = !mister;
  kinds.hidden = !layers && !mister;

  const inHand = () => soil.active || (layers?.tool.active ?? false) || (mister?.active ?? false);
  /** Takes the brushes in hand, or puts every tool for the ground back. */
  const shape = (on: boolean) => {
    settle();
    mist(false);
    if (layers) layers.tool.active = false;
    soil.active = on;
    letGo();
  };
  /** Shows the layers from the side to pour and draw in them, or puts everything back. */
  const pour = (on: boolean) => {
    if (!layers) return;
    shape(false);
    if (!on) return;
    layers.tool.active = true;
    layers.opening();
    changed();
  };
  function mist(on: boolean) {
    if (!mister) return;
    if (on) shape(false);
    mister.active = on;
    changed();
  }

  button.addEventListener("click", () => shape(!inHand()));
  soilButton.addEventListener("click", () => shape(true));
  layersButton.addEventListener("click", () => pour(true));
  mistButton.addEventListener("click", () => mist(true));

  return {
    inHand,
    settle() {
      soil.settle();
      layers?.tool.settle();
    },
    shape,
    mist,
    toggleLayers: () => pour(!layers?.tool.active),
    toggleMist: () => mist(!mister?.active),
    /** Drops what is being drawn, as when a second finger comes down. */
    cancel() {
      soil.cancel();
      layers?.tool.cancel();
    },
    /** Whether a press is under way that has not been let go. */
    get dragging() {
      return soil.dragging || (layers?.tool.dragging ?? false) || (mister?.dragging ?? false);
    },
    /** What the pointer works with now, if it is one of these. The mister takes only some presses. */
    get held(): Held | undefined {
      return layers?.tool.active ? layers.tool : soil.active ? soil : undefined;
    },
    refresh() {
      button.setAttribute("aria-pressed", String(inHand()));
      soilButton.setAttribute("aria-pressed", String(soil.active));
      layersButton.setAttribute("aria-pressed", String(layers?.tool.active ?? false));
      misting.hidden = !mister?.active;
      soilBar.refresh();
      layers?.bar.refresh();
      const home = soil.active ? find("ground") : layers?.tool.active ? find("layers") : misting;
      if (kinds.parentElement === home) return;
      const focused = kinds.contains(document.activeElement) ? (document.activeElement as HTMLElement) : undefined;
      home.prepend(kinds);
      focused?.focus();
    },
  };
}
