import { createSketch } from "../extras/sketch";
import type { Try } from "../tryouts";

export default {
  place: 205,
  label: "A page from a sketchbook",
  where: "Under More when you take a picture (P)",
  apart: true,
  make: createSketch,
} satisfies Try;
