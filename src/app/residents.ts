import type { Scene } from "three";
import type { Landscape } from "../landscape";
import type { ItemsView } from "../render/items";
import { createTracks } from "../render/tracks";
import { DAY_MS } from "../sim/growth";
import { isPlant, type Item } from "../sim/items";
import { doingAt, drawOf, foundAt, isAbout, posesOf } from "../sim/residents";
import type { JarState } from "../sim/state";
import { Room, type Spot } from "../sim/whereabouts";
import { RESTS, type Extra } from "./extras/extra";
import type { Hearsay } from "./comeBack";
import { keptPerJar } from "./kept";
import type { Notice } from "./notice";
import type { Picker } from "./pointer";
import { sayLives, sayLooking, sayOwnPlace } from "./tidingWords";

/** After less time away than this, everybody is where they were. */
const AWAY_MS = 60 * 60_000;
/** A plant is looked at from the day after it was put there until it is no longer new. */
const NEW = { from: DAY_MS / 3, to: 3 * DAY_MS } as const;
/** An hour at which all of them are out. */
const DUSK = 18.7;
/** So long nobody looks at another one. */
const NOTICES_MS = 1.5 * DAY_MS;

/** Somebody who may live in a jar. */
interface Living {
  /** What they were last found doing. */
  model: string;
  /** Where, when that was not at home. */
  at?: Spot | undefined;
  /** The place they have picked for themselves, what it is beside, and where that stood. */
  own?: { by: number; x: number; z: number; spot: Spot; /** Whether the player has been told of it. */ told?: boolean } | undefined;
  /** Their home, while the player has chosen them somewhere else. */
  home?: Spot | undefined;
}
interface Household {
  living: Record<string, Living>;
  /** The newest plant that somebody has looked at, or that was there before anybody was. */
  seen?: number;
  /** How old the jar was then. */
  seenAt?: number;
}
/** For each jar: the figures that may live there. */
const kept = keptPerJar("terrarium.residents");

function householdOf({ seed }: Pick<JarState, "seed">): Household {
  const read = kept.read(seed);
  if (typeof read !== "object" || read === null) return { living: {} };
  if ("living" in read) return read as Household;
  // At first only what they were doing was kept.
  return { living: Object.fromEntries(Object.entries(read as Record<string, string>).map(([id, model]) => [id, { model }])) };
}

/** The models that may be needed to show who lives in a jar. */
export const modelsAtHome = (state: Pick<JarState, "seed" | "items">): string[] => {
  const { living } = householdOf(state);
  return state.items.flatMap(({ id, model }) => (living[id] ? posesOf(model) : []));
};

const spotOf = ({ x, z, turn }: Spot): Spot => ({ x, z, turn });
const isAt = (item: Item, spot: Spot): boolean => item.x === spot.x && item.z === spot.z && item.turn === spot.turn;
const newest = (items: readonly Item[]): number => Math.max(0, ...items.filter(({ kind }) => isPlant(kind)).map(({ id }) => id));

interface Options {
  state: JarState;
  items: ItemsView;
  /** How long the player was away, in milliseconds. */
  away: number;
  /** The hour that the player sees, from 0 up to 24. */
  hour(): number;
  fetch(models: readonly string[]): Promise<unknown>;
  /** The landscape as it shows now. */
  look(): Landscape;
  scene: Scene;
  notice: Notice;
  /** The ray from the eye through where the pointer is. */
  pick: Picker;
}

/**
 * The experiment "residents": a small figure that the player lets live in the
 * jar is found doing something else when they come back. It is a figurine, so
 * nobody ever sees it move. In the evening it is at a place that it has picked
 * for itself, and now and then it looks at what was planted the day before.
 * The jar keeps it at home, where the player put it.
 */
export function createResidents({ state, items, away, hour, fetch, look, scene, notice, pick }: Options) {
  const button = document.querySelector<HTMLButtonElement>("#lives")!;
  const house = householdOf(state);
  const { living } = house;
  const tracks = createTracks();
  scene.add(tracks.group);
  let hidden: number | undefined;
  /** Who has come to look at a plant this time. */
  let looking: number | undefined;
  const itemOf = (id: string | number) => state.items.find((item) => item.id === Number(id));
  const save = () => kept.keep(state.seed, house);
  const show = () => {
    items.pose(state, new Map(Object.entries(living).map(([id, { model, at, home }]) => [Number(id), { model, at: home ? undefined : at }])));
    const { sound } = look().ground;
    const walks = sound !== "snow" && sound !== "sand" ? [] : Object.entries(living).flatMap(([id, { at, home }]) => {
      const item = itemOf(id);
      return item && at && !home ? [{ from: spotOf(item), to: at, scale: item.scale, model: item.model! }] : [];
    });
    tracks.lay(walks, items.lying.tops, look());
  };

  /** Finds everybody at whatever they do at this hour. */
  const lookIn = () => {
    const now = hour();
    looking = undefined;
    const ids = Object.keys(living).filter((id) => itemOf(id));
    for (const id of ids) {
      const one = living[id]!;
      one.at = undefined;
      one.model = itemOf(id)!.model!;
    }
    show();
    for (const id of ids) {
      const found = foundAt(itemOf(id)!.model, now);
      // Where there is no room for it, it stays as it is.
      if (found && items.fits(Number(id), found)) living[id]!.model = found;
    }
    if (state.soil.vessel.water === undefined) goOut(ids, now);
    save();
  };

  /** Lets some of them be elsewhere. */
  const goOut = (ids: readonly string[], now: number) => {
    /** Everything in the jar, with everybody else where they are by now. */
    const shown = () => state.items.map((item): Item => (living[item.id] ? { ...item, model: living[item.id]!.model, ...living[item.id]!.at } : item));
    const roomFor = (id: string) => {
      const all = shown();
      return { figure: all.find((item) => item.id === Number(id))!, room: new Room(state.soil, all.filter((item) => item.id !== Number(id)), items.water) };
    };
    const front = state.view.azimuth;

    const last = newest(state.items);
    house.seen ??= last;
    const plant = itemOf(last);
    if (plant && last > house.seen && plant.age >= NEW.from && plant.age <= NEW.to && state.age - (house.seenAt ?? -Infinity) >= NOTICES_MS) {
      for (const id of ids) {
        if (!isAbout(living[id]!.model)) continue;
        const { figure, room } = roomFor(id);
        const spot = room.beside(figure, plant, front, true);
        if (!spot) continue;
        living[id]!.at = spot;
        Object.assign(house, { seen: last, seenAt: state.age });
        looking = Number(id);
        break;
      }
    }

    // Whoever others look for goes first: the mouse reads where the hedgehog's lantern is.
    const order = ids.filter((id) => Number(id) !== looking).sort((a, b) => rankOf(living[a]!.model) - rankOf(living[b]!.model));
    for (const id of order) {
      const one = living[id]!;
      const errand = doingAt(itemOf(id)!.model, now)?.at;
      if (!errand || one.model !== foundAt(itemOf(id)!.model, now)) continue;
      const { figure, room } = roomFor(id);
      const { own } = one;
      const by = own && shown().find((item) => item.id === own.by);
      // A place beside somebody else stays a favourite on the evenings when they are elsewhere.
      if (own && by && (living[by.id] || (by.x === own.x && by.z === own.z)) && room.isStillFree(figure, own.spot)) one.at = own.spot;
      else {
        // Somebody who is only out to look at a plant is not where they usually are.
        for (const by of room.drawnTo(figure, errand).filter((item) => item.id !== looking)) {
          const spot = room.beside(figure, by, front, false);
          if (!spot) continue;
          one.own = { by: by.id, x: by.x, z: by.z, spot };
          one.at = spot;
          break;
        }
      }
    }
  };

  for (const [id, { home, at }] of Object.entries(living)) {
    const item = itemOf(id);
    if (!item || posesOf(item.model).length === 0) {
      delete living[id];
      continue;
    }
    // The page was closed while they were chosen, and nothing was done with them.
    if (home && at && isAt(item, at)) Object.assign(item, home);
    delete living[id]!.home;
  }
  if (away >= AWAY_MS) lookIn();
  show();

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") hidden = Date.now();
    else if (hidden !== undefined && Date.now() - hidden >= AWAY_MS && !items.attention.held) {
      // Whoever is chosen goes home first, or nobody would know any more where that is.
      for (const [id, one] of Object.entries(living)) if (one.home) letGo(id, one);
      lookIn();
      show();
    }
  });

  /** Whether somebody was just taken hold of. They are shown where the jar has them from the next frame on. */
  let taken = false;
  /** From now on the jar has them where they are seen, so that they can be taken up from there. */
  const takeHold = (id: number) => {
    const one = living[id];
    const item = itemOf(id);
    if (!one?.at || one.home || !item) return;
    one.home = spotOf(item);
    Object.assign(item, one.at);
    taken = true;
    save();
  };
  /** Whether a pointer is down. Then somebody may be about to be dragged. */
  let pressed = false;
  window.addEventListener(
    "pointerdown",
    (event) => {
      pressed = true;
      const touched = event.target instanceof HTMLCanvasElement ? items.pick(pick(event)) : undefined;
      if (touched) takeHold(touched.id);
    },
    { capture: true },
  );
  for (const end of ["pointerup", "pointercancel"]) window.addEventListener(end, () => void (pressed = false));
  /** When nothing was done with them, they still live where they did. Otherwise this is their home now. */
  const letGo = (id: string, one: Living) => {
    const item = itemOf(id);
    if (item && isAt(item, one.at!)) Object.assign(item, one.home);
    else one.at = one.own = undefined;
    delete one.home;
    save();
    show();
  };

  const chosen = (): Item | undefined => {
    const { selected } = items.attention;
    if (selected?.size !== 1) return undefined;
    const item = state.items.find(({ id }) => selected.has(id));
    return item && !isPlant(item.kind) && posesOf(item.model).length > 0 ? item : undefined;
  };
  button.addEventListener("click", () => {
    const item = chosen();
    if (!item) return;
    if (living[item.id]) delete living[item.id];
    else {
      living[item.id] = { model: item.model! };
      house.seen ??= newest(state.items);
      void fetch(posesOf(item.model));
      notice.say(sayLives(item), []);
    }
    save();
    show();
  });

  const extra: Extra = {
    step() {
      const item = chosen();
      button.hidden = !item;
      if (item) button.setAttribute("aria-pressed", String(!!living[item.id]));
      const { held, carried, selected } = items.attention;
      for (const { id, model } of state.items) {
        const one = living[id];
        if (!one) continue;
        const inHand = id === held || !!carried?.has(id);
        if (inHand || selected?.has(id)) {
          takeHold(id);
        } else if (one.home && !pressed) letGo(String(id), one);
        if (taken) {
          taken = false;
          show();
        }
        if (!inHand || one.model === model) continue;
        one.model = model!;
        save();
        show();
      }
      return RESTS;
    },
  };
  return {
    ...extra,
    /** What can be told of them now: that one looks at a plant, or once that one has found a place of its own. */
    news: (): Hearsay[] =>
      Object.entries(living).flatMap(([key, { at, own }]): Hearsay[] => {
        const id = Number(key);
        const item = itemOf(id);
        if (!item || !at) return [];
        if (id === looking) return [{ id, other: house.seen!, line: sayLooking(item, itemOf(house.seen!)!, state.items), news: `${key} looks`, worth: 7.5 }];
        const by = own && itemOf(own.by);
        if (!own || !by || own.told || at !== own.spot) return [];
        const there = living[by.id]?.at ?? by;
        if (there.x !== own.x || there.z !== own.z) return [];
        const told = () => {
          own.told = true;
          save();
        };
        return [{ id, other: by.id, line: sayOwnPlace(item, by, state.items), news: `${key} place`, worth: 6.5, told }];
      }),
    /** The jar on an evening, when everybody is at the place they like. */
    atDusk: (): JarState => ({
      ...state,
      items: state.items.map((item) => {
        const own = living[item.id]?.own;
        return own ? { ...item, ...own.spot, lift: 0, tilt: null, model: foundAt(item.model, DUSK) ?? item.model } : item;
      }),
    }),
  };
}

/** Whoever carries a light is there before those who look for one. */
const rankOf = (model: string): number => (drawOf("light", { kind: "ornament", model }) > 0 ? 0 : 1);
