import { createSeaSparkle } from "../extras/plankton";
import type { Try } from "../tryouts";

export default {
  place: 146,
  label: "A sea that glows",
  where: "At night, in landscapes by the sea or under it",
  make: createSeaSparkle,
} satisfies Try;
