import { existsSync } from "node:fs";
import { expect, it } from "vitest";
import { joined } from "../scripts/join-pictures.mjs";
import { inMood, MOODS, OFFERED, START_HERE } from "../src/app/moods";
import { groupSheet, landscapeSheet, moodSheet, sheets, START } from "../src/app/sheets";
import { split } from "../src/app/smallPictures";

it("takes joined pictures apart again, byte for byte", () => {
  const pictures = [["moss", [1, 2, 3]], ["Мъх", [4]], ["empty", []]].map(([name, bytes]) => ({ name, picture: Uint8Array.from(bytes) }));
  const file = joined(pictures);
  const back = split(file.buffer.slice(file.byteOffset, file.byteOffset + file.length));
  expect(back.map(({ name, picture }) => ({ name, picture: new Uint8Array(picture) }))).toEqual(pictures);
});

it("finds every landscape in the file that its part of the chooser asks for", () => {
  const { landscapes, thumbs } = sheets();
  const holds = (part, name) => expect(landscapes[landscapeSheet(part, name)], `${part}, ${name}`).toContain(name);
  for (const name of START_HERE) holds(START, name);
  for (const mood of MOODS) for (const name of inMood(mood)) holds(moodSheet(mood.label), name);
  for (const [name, { group }] of OFFERED) holds(groupSheet(group), name);
  for (const [folder, files] of Object.entries({ landscapes, thumbs })) {
    for (const name of Object.values(files).flat()) expect(existsSync(`public/${folder}/${name}.webp`), `${folder}/${name}`).toBe(true);
  }
});
