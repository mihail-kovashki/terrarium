import { Color } from "three";
import { landscapeOf, type Landscape } from "../landscape";
import type { Air } from "../render/air";
import type { Daylight } from "../render/daylight";
import { setRain } from "../render/glass";
import type { createLamps } from "../render/lamps";
import { setMoonlight } from "../render/moonlight";
import { dressItems } from "../render/shape";
import type { SoilView } from "../render/soil";
import { needsLightWords, type Stage } from "../render/stage";
import type { JarState } from "../sim/state";
import type { createSounds } from "./sound";
import { drawEvery } from "./stir";

interface Options {
  canvas: HTMLCanvasElement;
  state: JarState;
  stage: Stage;
  soil: SoilView;
  air: Air;
  lamps: ReturnType<typeof createLamps>;
  sounds: ReturnType<typeof createSounds>;
  /** Changes the landscape before it is shown, as a season does. */
  bend?: ((look: Landscape) => Landscape) | undefined;
  /** Puts it in the light of an hour, which happens after everything else. */
  light?: ((look: Landscape) => Daylight | undefined) | undefined;
  /** How much of a warm light falls on everything just now, from 0 to 1. */
  warmth?: (() => number) | undefined;
  /** Lets the place be heard. */
  heard(look: Landscape): void;
  /** Whether the sounds stay as they are. */
  hushed(): boolean;
  /** Called whenever the light has been shown again. */
  lit(): void;
}

export interface Look {
  /** The landscape as it shows now, before the light of the hour. */
  readonly now: Landscape;
  /** How bright glowing specks are. The landscape's own fade by day. */
  readonly specks: number;
  /** Whether rain runs down the glass. */
  readonly rains: boolean;
  /** Whether there is any wind. */
  readonly blows: boolean;
  /** How many milliseconds may pass between two pictures while something drifts. */
  readonly every: number;
  /** Dresses everything for the jar's landscape. Nothing in the jar is touched. */
  show(): void;
  /** Shows only the light again. */
  showLight(): void;
}

/** The same place with some of the blue taken out of its light. What is dark stays dark. */
export function warmed(look: Landscape, amount: number): Landscape {
  const tinted = (color: string, red: number, green: number, blue: number) => {
    const { r, g, b } = new Color(color);
    const part = (value: number, factor: number) => Math.min(value * (1 + (factor - 1) * amount), 1);
    return `#${new Color(part(r, red), part(g, green), part(b, blue)).getHexString()}`;
  };
  const { backdrop, light } = look;
  const behind = (color: string) => tinted(color, 1.12, 0.98, 0.74);
  return {
    ...look,
    backdrop: typeof backdrop === "string" ? behind(backdrop) : { top: behind(backdrop.top), bottom: behind(backdrop.bottom) },
    light: { ...light, color: tinted(light.color, 1.1, 0.9, 0.62), strength: light.strength * (1 + 0.18 * amount) },
  };
}

/** How the jar's landscape shows: the ground, the light, the air and the sounds of it. */
export function createLook({ canvas, state, stage, soil, air, lamps, sounds, bend, light, warmth, heard, hushed, lit }: Options): Look {
  const { vessel } = state.soil;
  let now = landscapeOf(state.landscape);
  let specks = 1;

  const showLight = () => {
    const warm = warmth?.() ?? 0;
    const hour = light?.(now);
    const day = hour && warm > 0 ? { ...hour, look: warmed(hour.look, warm) } : hour;
    const look = day?.look ?? (warm > 0 ? warmed(now, warm) : now);
    if (day) stage.light(day);
    else stage.dress(look);
    // A landscape that is dark at any hour was made to look right as it is.
    const night = day && hour!.look !== now ? day.night : 0;
    setMoonlight(night);
    air.dress(look);
    dressItems(look, vessel);
    lamps.dress(look, night);
    specks = day && now.specks?.glow ? Math.max(day.night, 0.2) : 1;
    document.body.dataset.tone = needsLightWords(look) ? "dark" : "light";
    lit();
  };
  return {
    get now() {
      return now;
    },
    get specks() {
      return specks;
    },
    get rains() {
      return !!now.rain;
    },
    get blows() {
      return now.wind?.strength !== 0;
    },
    get every() {
      return drawEvery(now);
    },
    show() {
      const own = landscapeOf(state.landscape);
      now = bend?.(own) ?? own;
      setRain(now.rain ?? 0);
      canvas.style.filter = now.filter ?? "";
      soil.dress(now);
      if (!hushed()) {
        sounds.setGround(now.ground.sound);
        heard(now);
      }
      showLight();
    },
    showLight,
  };
}
