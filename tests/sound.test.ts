import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createSounds, MUTE_KEY } from "../src/app/sound";
import { SAVE_KEY, type Store } from "../src/app/storage";

function memoryStore(initial: Record<string, string> = {}) {
  const items = new Map(Object.entries(initial));
  const store: Store = {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => void items.set(key, value),
  };
  return { items, store };
}

const blocked = (): Store => {
  throw new Error("blocked");
};

/** Counts attempts to start audio. Failing them also shows that the game carries on without it. */
const started = vi.fn();
let activation: { hasBeenActive: boolean };

beforeEach(() => {
  started.mockClear();
  activation = { hasBeenActive: true };
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.stubGlobal("window", new EventTarget());
  vi.stubGlobal("navigator", { userActivation: activation });
  vi.stubGlobal(
    "AudioContext",
    class {
      constructor() {
        started();
        throw new Error("no audio here");
      }
    },
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const touch = () => window.dispatchEvent(new Event("pointerdown"));

describe("muting", () => {
  it("starts with sound on", () => {
    expect(createSounds(() => memoryStore().store).muted).toBe(false);
  });

  it("is remembered both ways, under its own key", () => {
    const { items, store } = memoryStore({ [SAVE_KEY]: "a jar" });
    createSounds(() => store).setMuted(true);
    expect(items.get(MUTE_KEY)).toBe("true");
    const again = createSounds(() => store);
    expect(again.muted).toBe(true);
    again.setMuted(false);
    expect(createSounds(() => store).muted).toBe(false);
    expect(items.get(SAVE_KEY)).toBe("a jar");
  });

  it("works for this visit when storage is blocked", () => {
    const sounds = createSounds(blocked);
    expect(sounds.muted).toBe(false);
    sounds.setMuted(true);
    expect(sounds.muted).toBe(true);
  });
});

describe("starting audio", () => {
  it("waits until the player has touched the page", () => {
    const sounds = createSounds(() => memoryStore().store);
    sounds.land("rock", 1);
    sounds.soil(0.1);
    sounds.setMuted(false);
    expect(started).not.toHaveBeenCalled();
    touch();
    expect(started).toHaveBeenCalledOnce();
  });

  it("waits for a touch that the browser accepts", () => {
    activation.hasBeenActive = false;
    createSounds(() => memoryStore().store);
    touch();
    expect(started).not.toHaveBeenCalled();
    activation.hasBeenActive = true;
    window.dispatchEvent(new Event("pointerup"));
    expect(started).toHaveBeenCalledOnce();
  });

  it("does not start while muted", () => {
    const sounds = createSounds(() => memoryStore({ [MUTE_KEY]: "true" }).store);
    touch();
    sounds.land("fern", 1);
    expect(started).not.toHaveBeenCalled();
    sounds.setMuted(false);
    expect(started).toHaveBeenCalledOnce();
  });

  it("carries on silently when there is no audio", () => {
    const sounds = createSounds(() => memoryStore().store);
    touch();
    expect(() => {
      sounds.land("wood", 1);
      sounds.soil(0.1);
    }).not.toThrow();
  });
});
