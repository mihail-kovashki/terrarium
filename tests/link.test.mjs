import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { linkTags } from "../scripts/link.mjs";

const pictureAt = (address) => linkTags(address).find(({ attrs }) => "property" in attrs && attrs.property === "og:image")?.attrs.content;

describe("a link to the game in a chat", () => {
  it("shows the picture that lies beside the page", () => {
    expect(pictureAt("https://jar.example")).toBe("https://jar.example/link.jpg");
    expect(pictureAt("https://jar.example/friends-1")).toBe("https://jar.example/friends-1/link.jpg");
    expect(pictureAt("https://jar.example/friends-1/index.html?game=whole#jar")).toBe("https://jar.example/friends-1/link.jpg");
  });

  it("needs a full address, and does without a picture when there is none", () => {
    expect(linkTags(undefined)).toEqual([]);
    expect(() => linkTags("jar.example")).toThrow();
    expect(() => linkTags("file:///home/jar")).toThrow();
  });

  it("does not tell that the jar grows", () => {
    const page = readFileSync("index.html", "utf8");
    const said = [...page.matchAll(/<meta (?:name|property)="(?:og:)?description" content="([^"]+)"/g)].map(([, words]) => words);
    expect(said).toHaveLength(2);
    for (const words of said) expect(words).not.toMatch(/grow/i);
  });
});
