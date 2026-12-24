import { createPages } from "../pages";
import type { Try } from "../tryouts";

export default {
  place: 140,
  label: "What it remembers",
  where: "In the Jar menu: the jar on its first day, after a week, a month and a year",
  make: (game) => ({ cover: createPages(game) }),
} satisfies Try;
