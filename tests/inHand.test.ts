import * as THREE from "three";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createArrangeKeys } from "../src/app/arrangeKeys";
import { createArrangeTool } from "../src/app/arrangeTool";
import { createClipboard } from "../src/app/clipboard";
import { newJar } from "../src/landscape";
import { ItemsView } from "../src/render/items";
import { SCALE } from "../src/sim/items";

const canvas = { style: {} } as HTMLCanvasElement;
const fern = { kind: "fern", models: [] } as never;

/** A hand over a jar, seen from straight above, where a hundred pixels are as wide as the jar's own unit. */
function hand() {
  const state = newJar("forest", 3, 0);
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 5, 0.01);
  const tool = createArrangeTool({
    canvas,
    camera,
    state,
    view: new ItemsView(state),
    pick: ({ clientX, clientY }) => new THREE.Raycaster(new THREE.Vector3(clientX / 100, 5, clientY / 100), new THREE.Vector3(0, -1, 0)),
    clipboard: createClipboard(() => undefined as never),
    change() {},
    record() {},
    snap: () => 0,
    plan: () => false,
    fetch: async () => {},
    byHand: true,
    pressedIn() {},
  });
  const at = (x: number, y: number, more = {}) =>
    ({ clientX: x, clientY: y, target: canvas, pointerId: 1, pointerType: "mouse", button: 0, buttons: 1, timeStamp: 0, shiftKey: false, ...more }) as unknown as PointerEvent;
  const keys = createArrangeKeys(tool, camera, () => {});
  return { state, tool, at, key: (key: string) => keys({ key, target: canvas } as unknown as KeyboardEvent) };
}

beforeEach(() => {
  vi.stubGlobal("document", { querySelector: () => ({ style: {}, hidden: true }) });
  vi.stubGlobal("window", { clearTimeout() {}, setTimeout: () => 0 });
  vi.stubGlobal("HTMLInputElement", class {});
});

describe("something in hand", () => {
  /** The size with which it is put down, after something was done to it. */
  const putDown = (act: (now: ReturnType<typeof hand>) => void) => {
    const now = hand();
    now.tool.take(fern);
    now.tool.move(now.at(0, 0, { buttons: 0 }));
    act(now);
    now.tool.press(now.at(0, 0));
    now.tool.release(now.at(0, 0));
    return now.state.items[0]!;
  };
  const plain = () => putDown(() => {});

  it("changes its size and turns with the keys that do so in the jar", () => {
    const larger = putDown(({ key }) => ["=", "=", "."].forEach((one) => expect(key(one)).toBe(true)));
    expect(larger.scale).toBeCloseTo(plain().scale * 1.03 ** 2);
    expect(larger.turn).toBeCloseTo(plain().turn + Math.PI / 36);
    expect(putDown(({ key }) => void Array.from({ length: 99 }, () => key("-"))).scale).toBe(SCALE.smallest);
  });

  it("leaves these keys to others when the hand is empty", () => {
    expect(hand().key("=")).toBe(false);
  });

  it("is drawn larger while it is planted, and comes back when the hand does", () => {
    const { scale } = plain();
    const drawn = (...ys: number[]) => {
      const now = hand();
      now.tool.take(fern);
      now.tool.move(now.at(0, 0, { buttons: 0 }));
      now.tool.press(now.at(0, 0));
      for (const y of ys) now.tool.move(now.at(0, y));
      now.tool.release(now.at(0, ys.at(-1)!));
      return now.state.items[0]!.scale;
    };
    expect(drawn(-10)).toBeCloseTo(scale);
    expect(drawn(-80)).toBeGreaterThan(scale * 1.2);
    expect(drawn(-80, 0)).toBeCloseTo(scale);
  });

  it("gives the next one the same size, a little differently, as long as Shift is held", () => {
    const row = (keys: number) => {
      const now = hand();
      now.tool.take(fern);
      now.tool.move(now.at(0, 0, { buttons: 0 }));
      for (let i = 0; i < keys; i++) now.key("=");
      for (const x of [0, 40]) {
        now.tool.move(now.at(x, 0, { buttons: 0 }));
        now.tool.press(now.at(x, 0));
        now.tool.release(now.at(x, 0, { shiftKey: true }));
      }
      return now.state.items.map(({ scale }) => scale);
    };
    const [plain, larger] = [row(0), row(5)];
    expect(larger).toHaveLength(2);
    larger.forEach((scale, i) => expect(scale).toBeCloseTo(plain[i]! * 1.03 ** 5));
  });
});
