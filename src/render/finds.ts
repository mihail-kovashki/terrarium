import * as THREE from "three";
import { DAY_MS } from "../sim/growth";
import { groundHeight } from "../sim/ground";
import { findItem, reachOf } from "../sim/items";
import { lerp, smooth } from "../sim/math";
import { budShape } from "../sim/shapes/bud";
import { findShape } from "../sim/shapes/found";
import { fitPlant } from "../sim/shapes/fit";
import { soilHeight } from "../sim/soil";
import { belongs, hasFlown, isAhead, isTrace, stays, type Find, type FindName } from "../sim/finds";
import type { JarState } from "../sim/state";
import type { ItemsView } from "./items";
import { MATERIALS, shapeGeometry } from "./shape";

/** How long one takes to come up, and how long after another the next begins, in seconds. */
const COMES = 2.6;
const APART = 0.9;
/** A butterfly takes longer to spread its wings, and longer still until it has dried them. */
const LASTS: Partial<Record<FindName, number>> = { chrysalis: 24 };
const lasts = ({ what }: Find) => LASTS[what] ?? COMES;
/** When the jar grew older by more than this from one picture to the next, nobody was looking. */
const UNSEEN = 60_000;
/** Time to look around before the first one. */
const FIRST = 1.4;
const FALLS_FROM = 0.5;
/** It goes on growing for this long after it came. */
const RIPE = 1.5 * DAY_MS;
/** How grown it is as soon as it is there. */
const AT_ONCE = 0.45;
/** What was announced by a bud is open when it comes. */
const AT_ONCE_FROM_BUD = 0.78;
/** For this part of the time a bud gives way, and then what was in it opens. */
const PARTS = 0.3;
/** A bud swells for about this long. */
const SWELLS = DAY_MS / 3;
const SIZE: Record<FindName, number> = { mushrooms: 0.62, shoot: 1, flower: 0.62, bloom: 1, leaves: 1, acorn: 1, snail: 1, shell: 1, cone: 1, feather: 1, clam: 1, chrysalis: 1, boat: 1, bed: 1 };
/** What is easily overlooked is drawn a little larger while it waits. */
const LARGER: Partial<Record<FindName, number>> = { mushrooms: 1.35, flower: 1.2, shoot: 1.2 };
/** These are the same thing before and after, only closed at first. Everything else comes out of a bud. */
const OPENS: ReadonlySet<FindName> = new Set(["bloom", "clam", "chrysalis"]);

interface Shown {
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
  /** How grown it is drawn, and on which ground. */
  part: number;
  /** Whether it was seen as a bud before, and whether that is what is drawn. */
  budded: boolean;
  bud: boolean;
  soil: JarState["soil"];
  /** Whether the butterfly is gone from its chrysalis. That is only found out when nobody looks. */
  flown: boolean;
  /** Seconds until it is all there. */
  left: number;
}

/** Draws what came by itself. */
export function createFindsView(state: JarState, items: ItemsView, buds = false) {
  const group = new THREE.Group();
  const shown = new Map<Find, Shown>();
  const top = new THREE.Vector3();
  let lastAge = state.age;
  let given: { finds: readonly Find[] } | undefined;

  /** Whether the player put something where it stands. It waits below, and is there again when that is taken away. */
  const covered = ({ what, x, z }: Find) =>
    what !== "bloom" &&
    (groundHeight(items.lying.tops, x, z) - soilHeight(state.soil, x, z) > 0.012 || state.items.some((item) => Math.hypot(item.x - x, item.z - z) < reachOf(item) * 0.8));

  const sideOf = ({ what, by, x, z }: Find): number | undefined => {
    const on = findItem(state, by);
    return what === "bloom" || !on ? undefined : Math.atan2(x - on.x + x * 0.4, z - on.z + z * 0.4);
  };

  const model = (find: Find, open: number, bud: boolean, flown: boolean) => {
    const { what, x, z, by, seed } = find;
    const on = findItem(state, by);
    const isBud = bud && (what === "chrysalis" || !OPENS.has(what));
    const shape = isBud ? budShape(find, open) : findShape(find, on?.kind, bud ? 0 : open, flown);
    const scale = isBud ? (LARGER[what] ?? 1) : SIZE[what] * (what === "bloom" ? on?.scale ?? 1 : 1);
    // A shell opens to the side where somebody can look into it, and a twig shows what hangs on it.
    const turn = what === "clam" || what === "chrysalis" ? (sideOf(find) ?? 0) + ((seed % 100) / 100 - 0.5) * 0.7 : (seed % 628) / 100;
    if (what === "bloom") return shapeGeometry(shape).rotateY(turn).scale(scale, scale, scale);
    return shapeGeometry({ ...shape, ...fitPlant(shape, { x, z, turn, scale, tilt: null, lift: 0 }, { soil: state.soil }) });
  };

  const foot = ({ what, by, x, z }: Find) => {
    if (what !== "bloom") return top.set(x, soilHeight(state.soil, x, z), z);
    return items.topOf(by, top);
  };

  /** The spines of a barrel cactus stand higher than the place where it flowers. */
  const sunk = ({ by }: Find) => {
    const on = findItem(state, by);
    return (on?.kind === "cactus" ? -0.055 : -0.018) * (on?.scale ?? 1);
  };

  return {
    group,
    covered,
    /** Where it is, to look at it from close by. */
    placeOf: (find: Find): THREE.Vector3 | undefined => foot(find)?.clone(),
    /** The side it stands on, seen from what it came beside, or undefined when it can be seen from anywhere. */
    sideOf,
    /** Keeps these out of sight until they are welcomed. */
    hold: (finds: readonly Find[]) => finds.forEach((find) => void (shown.get(find)!.left = Infinity)),
    /** These were seen as buds. Until they are welcomed they stand there as such. */
    fromBuds: (finds: readonly Find[]) => finds.forEach((find) => void (shown.get(find)!.budded = true)),
    /** Lets these come up before the player's eyes, one after another, the first after so many seconds. */
    welcome(finds: readonly Find[], first = FIRST) {
      finds.forEach((find, i) => {
        const one = shown.get(find);
        if (one) one.left = first + i * APART + lasts(find);
      });
    },
    /** Shows what is there now. */
    show() {
      if (given?.finds === state.finds) return;
      given = { finds: state.finds };
      for (const [find, { mesh }] of shown) {
        if (state.finds.includes(find)) continue;
        mesh.geometry.dispose();
        group.remove(mesh);
        shown.delete(find);
      }
      for (const find of state.finds) {
        if (shown.has(find) || isTrace(find)) continue;
        const mesh = new THREE.Mesh(new THREE.BufferGeometry(), MATERIALS.plain);
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.frustumCulled = false;
        group.add(mesh);
        shown.set(find, { mesh, part: -1, budded: false, bud: false, soil: state.soil, flown: hasFlown(find, state.age), left: 0 });
      }
    },
    /** Moves them on, and returns whether anything still comes up. */
    step(seconds: number): boolean {
      let busy = false;
      const unseen = state.age - lastAge > UNSEEN;
      lastAge = state.age;
      for (const [find, one] of shown) {
        const { mesh } = one;
        one.left = Math.max(one.left - seconds, 0);
        const come = 1 - Math.min(one.left / lasts(find), 1);
        const parts = (PARTS * COMES) / lasts(find);
        const flown = unseen ? hasFlown(find, state.age) : one.flown;
        const at = come > 0 && stays(find, state.age) && belongs(find, state) && !covered(find) ? foot(find) : undefined;
        mesh.visible = !!at;
        if (one.left > 0) busy = true;
        if (!at) continue;
        // A flower on a cactus opens, and everything else only gets larger.
        const ripe = Math.min((buds ? AT_ONCE_FROM_BUD : AT_ONCE) + (state.age - find.born) / RIPE, 1);
        const ahead = isAhead(find, state.age);
        const bud = ahead || (one.budded && come < parts);
        const opens = one.budded ? Math.max((come - parts) / (1 - parts), 0) : come;
        const part = bud ? Math.min(Math.max(1 - (find.born - state.age) / SWELLS, 0), 1) : OPENS.has(find.what) ? smooth(opens) : ripe;
        if (bud !== one.bud || flown !== one.flown || Math.abs(part - one.part) > (LASTS[find.what] ? 0.015 : 0.04) || (part === 1 && one.part < 1) || one.soil !== state.soil) {
          mesh.geometry.dispose();
          mesh.geometry = model(find, part, bud, flown);
          Object.assign(one, { part, bud, flown, soil: state.soil });
        }
        const falls = find.what === "leaves" ? 1 - come : 0;
        mesh.position.copy(at);
        mesh.position.y += find.what === "bloom" ? sunk(find) : FALLS_FROM * falls ** 1.6;
        mesh.rotation.set(Math.sin(falls * 9) * 0.5 * falls, falls * 2.4, Math.sin(falls * 7) * 0.4 * falls);
        // Where there was a bud, the last of it is as small as the first of what comes out of it. A cactus flower is the same thing all along.
        const size = !one.budded || ahead ? smooth(Math.min(come * (find.what === "leaves" ? 4 : 1), 1)) : OPENS.has(find.what) ? 1 : bud ? 1 - 0.5 * smooth(come / parts) : lerp(0.3, 1, smooth(opens));
        mesh.scale.setScalar(Math.max(size, 0.001));
      }
      return busy;
    },
  };
}
