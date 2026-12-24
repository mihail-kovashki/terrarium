import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { createPicker } from "../src/app/pointer";
import { createSoilTool } from "../src/app/soilTool";
import type { SoilView } from "../src/render/soil";
import { newJar } from "../src/landscape";

/** Ground two units wide, seen from straight above in a window of 400 pixels, where it ends 100 pixels from the middle. */
function ground() {
  const camera = new THREE.PerspectiveCamera(90, 1);
  camera.position.y = 2;
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  const canvas = { clientHeight: 400, getBoundingClientRect: () => ({ left: 0, top: 0, width: 400, height: 400 }) } as unknown as HTMLCanvasElement;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial());
  const state = newJar("dry-sands", 3, 0);
  let bed = { soil: state.soil, layers: state.layers, scatter: state.scatter, lines: state.lines, furrows: state.furrows, trails: state.trails };
  const tool = createSoilTool({
    canvas,
    camera,
    view: { mesh, highlight() {}, seen: (all: unknown) => all } as unknown as SoilView,
    pick: createPicker(canvas, camera),
    bed: () => bed,
    allows: () => true,
    byHand: true,
    treads: false,
    age: () => 0,
    stones: () => [],
    change: (next) => void (bed = next as typeof bed),
    moved() {},
    finish() {},
  });
  tool.active = true;
  const at = (x: number) => ({ clientX: x, clientY: 200, target: canvas, pointerId: 1, pointerType: "mouse", button: 0, buttons: 1 }) as unknown as PointerEvent;
  return { tool, at, furrows: () => bed.furrows };
}

describe("a press beside the ground", () => {
  const named = (tool: ReturnType<typeof ground>["tool"], name: string) => tool.brushes.find((brush) => brush.name === name)!;

  it.each(["pull", "smooth", "spoon", "rake"])("belongs to the %s when it only just misses", (name) => {
    for (const [x, taken] of [[290, true], [312, true], [323, true], [330, false], [390, false]] as const) {
      const { tool, at } = ground();
      tool.brush = named(tool, name);
      expect(tool.press(at(x))).toBe(taken);
    }
  });

  it("lets the rake draw on from the edge", () => {
    const { tool, at, furrows } = ground();
    const before = furrows().length;
    tool.brush = named(tool, "rake");
    tool.press(at(315));
    for (let x = 300; x >= 200; x -= 10) tool.move(at(x));
    tool.release(at(200));
    expect(furrows().length).toBe(before + 1);
  });
});
