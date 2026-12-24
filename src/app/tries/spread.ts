import { createSpread } from "../extras/spread";
import type { Try } from "../tryouts";

export default {
  place: 181,
  label: "Flowers that spread",
  where: "From the second week on, small flowers spread over the ground around your plants, in woods, meadows and gardens",
  make: createSpread,
} satisfies Try;
