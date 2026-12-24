import { describe, expect, it } from "vitest";
import { placeOf } from "../src/app/wayBack";

const PHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)";
const ANDROID = "Mozilla/5.0 (Linux; Android 15; Pixel 8";

describe("where the page is open", () => {
  it.each([
    ["safari", `${PHONE} Version/18.5 Mobile/15E148 Safari/604.1`],
    ["safari", "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15"],
    ["browser", `${PHONE} CriOS/138.0.0.0 Mobile/15E148 Safari/604.1`],
    ["browser", `${ANDROID}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Mobile Safari/537.36`],
    ["browser", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36"],
    ["app", `${PHONE} Mobile/15E148 [FBAN/MessengerForiOS;FBAV/510.0]`],
    ["app", `${PHONE} Mobile/15E148`],
    ["app", `${ANDROID}; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/138.0.0.0 Mobile Safari/537.36`],
  ])("is %s", (place, agent) => expect(placeOf(agent, false)).toBe(place));

  it("is the home screen, though an iPhone names no Safari there", () => expect(placeOf(`${PHONE} Mobile/15E148`, true)).toBe("home"));
});
