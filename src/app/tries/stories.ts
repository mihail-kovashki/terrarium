import { createStories } from "../extras/stories";
import type { Try } from "../tryouts";

export default {
  place: 156,
  label: "Small stories",
  where: "Put a mouse or a hedgehog in the jar and come back tomorrow. While nobody looks, it gets on with something",
  make: createStories,
} satisfies Try;
