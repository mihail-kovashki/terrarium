import { createDewAndMist } from "../extras/dew";
import type { Try } from "../tryouts";

export default {
  place: 110,
  label: "Dew and mist",
  where: "In the morning, or with Mist, behind Ground",
  onBench: "In the morning, or with Mist in the Water drawer",
  // An aquarium is under water, so it has neither.
  make: (game) => (game.state.soil.vessel.water === undefined ? createDewAndMist(game) : undefined),
} satisfies Try;
