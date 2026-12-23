import type * as THREE from "three";
import { createPortraits } from "../render/portrait";
import { loadModels } from "../render/shape";
import { serialize } from "../sim/save";
import type { JarState } from "../sim/state";

const PICTURES = "terrarium-shelf-1";
/** A quiet moment between two pictures, in milliseconds, so that the page stays quick. */
const PAUSE = 60;

interface Wanting {
  state: JarState;
  image: HTMLImageElement;
}

export interface JarPictures {
  /** Fills the images one by one. Whatever was still to come from an earlier call is dropped. */
  show(cards: readonly Wanting[]): Promise<void>;
  /** Lets go of everything, once the images are gone. */
  stop(): void;
}

/**
 * Pictures of the player's own jars. One is kept until its jar changes or a
 * day has passed, and is then taken again while the old one still shows.
 * `drawn` is called after each, because it has dressed what all jars share.
 */
export function createJarPictures(renderer: () => THREE.WebGLRenderer, drawn: () => void): JarPictures {
  /** Counts up, so that work for an earlier time stops. */
  let visit = 0;
  let portraits: ReturnType<typeof createPortraits> | undefined;
  const addresses: string[] = [];

  const fill = (image: HTMLImageElement, blob: Blob) => {
    const address = URL.createObjectURL(blob);
    addresses.push(address);
    image.src = address;
    image.classList.add("there");
  };

  const stop = () => {
    visit += 1;
    portraits?.rest();
    portraits = undefined;
    for (const address of addresses.splice(0)) URL.revokeObjectURL(address);
  };

  return {
    stop,
    async show(cards) {
      stop();
      const mine = visit;
      const kept = "caches" in window ? await caches.open(PICTURES).catch(() => undefined) : undefined;
      const wanting: (Wanting & { key: string })[] = [];
      for (const { state, image } of cards) {
        const key = keyOf(state);
        const fresh = await kept?.match(key);
        const any = fresh ?? (await kept?.match(key, { ignoreSearch: true }));
        const blob = await any?.blob();
        if (mine !== visit) return;
        if (blob) fill(image, blob);
        if (!fresh) wanting.push({ state, image, key });
      }
      for (const { state, image, key } of wanting) {
        await loadModels(state.items.flatMap(({ model }) => model ?? []));
        await new Promise((done) => window.setTimeout(done, PAUSE));
        if (mine !== visit) return;
        try {
          portraits ??= createPortraits(renderer());
          const picture = portraits.draw(state);
          drawn();
          const blob = await new Promise<Blob | null>((done) => picture.toBlob(done, "image/webp", 0.9));
          if (!blob || mine !== visit) continue;
          fill(image, blob);
          await kept?.delete(key, { ignoreSearch: true });
          await kept?.put(key, new Response(blob));
        } catch (error) {
          console.warn("A jar could not be drawn", error);
        }
      }
    },
  };
}

/** Changes whenever the jar would look different, and once a day because it grows. */
function keyOf(state: JarState): string {
  const still = { ...state, lastSeen: 0, nextId: 0, view: state.soil.vessel.view, items: state.items.map((item) => ({ ...item, age: 0 })) };
  const text = serialize(still);
  let hash = 5381;
  for (let i = 0; i < text.length; i++) hash = (Math.imul(hash, 33) ^ text.charCodeAt(i)) >>> 0;
  const day = Math.floor(Math.max(0, ...state.items.map(({ age }) => age)) / 86_400_000);
  return `/shelf/${state.seed}?of=${hash}-${day}`;
}
