import { createGiving } from "../giving";
import type { Try } from "../tryouts";

export default {
  place: 220,
  label: "Give a jar to somebody",
  where: "In the Jar menu, Show or give: a link that opens your jar for somebody else, wrapped",
  apart: true,
  make: createGiving,
} satisfies Try;
