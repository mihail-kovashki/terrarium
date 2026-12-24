import { createNights } from "../extras/nights";
import type { Try } from "../tryouts";

export default {
  place: 147,
  label: "Lights of the night",
  where: "After dark, in landscapes such as Rice steps, Fern gully and Pitcher bog",
  make: createNights,
} satisfies Try;
