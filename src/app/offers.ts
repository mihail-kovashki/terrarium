import { landscapeOf } from "../landscape";
import type { ItemKind } from "../sim/items";
import { SPECIES } from "../sim/species";
import { FAMILIES, modelsOf } from "./models";

/** Something the player can put in the jar. */
export interface Offer {
  /** A plant's kind, or the family of a model, such as "rock-river". */
  name: string;
  kind: ItemKind;
  label: string;
  group: string;
  /** Other words somebody might search for it with. */
  also: string;
  /** The models it comes as, one of which is picked each time. Empty when it is made in code. */
  models: readonly string[];
}

const GROUPS: Record<string, string> = { rock: "rocks", wood: "wood", ornament: "ornaments" };

/** Ornaments are too many for one group. One that isn't listed here stays under "ornaments". */
const ORNAMENTS: Record<string, readonly string[]> = {
  garden: ["bridge", "cairn", "gate", "greenhouse", "lantern", "pot", "step", "well"],
  "buildings and ruins": ["arch", "block", "cog", "column", "lighthouse", "rail", "wall"],
  storybook: ["beehive", "cottage", "door", "frog", "hedgehog", "mole", "mouse", "signpost", "swing", "tent", "tortoise", "weathercock", "windmill"],
  "storybook belongings": ["barrow", "basket", "bench", "boots", "campfire", "ladder", "lights", "molehill", "tea", "washing"],
  "sea and shore": ["boat", "coral", "paperboat", "shell", "starfish", "urchin", "whale"],
  "fossils and crystals": ["amethyst", "ammonite", "bones", "crystal", "fossil", "geode", "skull"],
};

/** Words that aren't in a family's name or group, but that people may well type. */
const ALSO: Record<string, string> = {
  "ornament-amethyst": "purple gem mineral",
  "ornament-ammonite": "shell spiral",
  "ornament-arch": "stone",
  "ornament-barrow": "cart garden flowers",
  "ornament-basket": "mushroom acorn berries picnic",
  "ornament-beehive": "bees honey skep",
  "ornament-bench": "seat sit",
  "ornament-block": "stone",
  "ornament-boat": "ship wreck",
  "ornament-boots": "umbrella wellingtons shoes rain",
  "ornament-cairn": "cairn balanced pile zen",
  "ornament-campfire": "camp kettle light warm",
  "ornament-cog": "gear machine metal",
  "ornament-column": "pillar temple stone",
  "ornament-cottage": "house home mushroom",
  "ornament-crystal": "gem mineral",
  "ornament-door": "house home hill hole",
  "ornament-frog": "character animal toad umbrella fishing",
  "ornament-gate": "door japanese torii moon",
  "ornament-geode": "gem mineral amethyst",
  "ornament-greenhouse": "glasshouse",
  "ornament-hedgehog": "character animal lantern",
  "ornament-ladder": "climb steps",
  "ornament-lantern": "lamp light japanese",
  "ornament-lighthouse": "tower lamp light",
  "ornament-mole": "character animal gardener garden spade dig",
  "ornament-molehill": "mole home house burrow earth heap hole",
  "ornament-mouse": "character animal book scarf",
  "ornament-lights": "lantern lamp fairy light garland party candle",
  "ornament-paperboat": "ship origami",
  "ornament-pot": "terracotta",
  "ornament-rail": "train track mine cart",
  "ornament-signpost": "sign post postbox letterbox mail letter arrow",
  "ornament-skull": "bone ram deer",
  "ornament-step": "path",
  "ornament-swing": "tree rope wheel play",
  "ornament-tea": "teapot cup teacup table mushroom picnic",
  "ornament-tent": "camp camping",
  "ornament-tortoise": "character animal turtle desert",
  "ornament-wall": "stone brick",
  "ornament-washing": "laundry clothes socks",
  "ornament-weathercock": "weather vane rooster cock wind arrow",
  "ornament-well": "water",
  "ornament-whale": "skeleton rib",
  "ornament-windmill": "house mill tower",
  "rock-crag": "mountain",
  "rock-dripstone": "cave stalagmite",
  "rock-granite": "boulder tor",
  "rock-quartz": "white marble",
  "rock-island": "sky grass flying",
  "rock-ice": "snow frozen",
  "rock-lava": "volcano",
  "rock-pebbles": "stones gravel",
  "rock-red": "desert mountain",
  "wood-charred": "fire black",
  "wood-forest": "trunk",
  "wood-fungus": "mushroom shelf trunk",
  "wood-mangrove": "water shore",
  "wood-petrified": "fossil stone",
  "wood-rails": "fence",
  "wood-snag": "trunk",
  "wood-spider": "aquarium branch",
};

const groupOf = (kind: string, look: string): string =>
  (kind === "ornament" && Object.keys(ORNAMENTS).find((group) => ORNAMENTS[group]!.includes(look))) || GROUPS[kind] || kind;

const OFFERS: ReadonlyMap<string, Offer> = new Map(
  [
    ...[...SPECIES].map(([kind, { label, group }]) => ({ name: kind, kind, label, group, also: "", models: [] })),
    ...FAMILIES.map((family) => ({
      name: `${family.kind}-${family.look}`,
      kind: family.kind,
      label: family.label,
      group: groupOf(family.kind, family.look),
      also: ALSO[`${family.kind}-${family.look}`] ?? "",
      models: modelsOf(family),
    })),
  ].map((offer) => [offer.name, offer]),
);

export interface Offers {
  /** What is in the bar itself. */
  first: readonly Offer[];
  /** What is one click further away. */
  more: readonly Offer[];
  /** The groups of plants that suit the landscape best. */
  nearest: readonly string[];
}

/** A landscape only decides what comes first. Everything is always on offer. */
export function offers(landscape: string): Offers {
  const first = landscapeOf(landscape).first.flatMap((name) => OFFERS.get(name) ?? []);
  const groups = first.flatMap(({ name, group }) => (SPECIES.has(name) ? [group] : []));
  const count = (group: string) => groups.filter((one) => one === group).length;
  const nearest = [...new Set(groups)].sort((a, b) => count(b) - count(a)).slice(0, 2);
  return { first, more: [...OFFERS.values()].filter((offer) => !first.includes(offer)), nearest };
}

/** What goes by this name, if this version has it. */
export const offerNamed = (name: string): Offer | undefined => OFFERS.get(name);
