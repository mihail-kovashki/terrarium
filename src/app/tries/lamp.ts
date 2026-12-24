import { createLamp } from "../extras/lamp";
import type { Try } from "../tryouts";

export default {
  place: 75,
  label: "A lamp to work by",
  where: "After dark, take something in hand: a small lamp comes on, and goes out when you are done",
  apart: true,
  make: createLamp,
} satisfies Try;
