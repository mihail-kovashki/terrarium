import { expect, it, vi } from "vitest";
import type { Bench } from "../src/app/ambience";
import { playRecording } from "../src/app/recordings";

const LENGTH = 46;

/** Just enough of an audio context to write down which pieces are played. */
function listening() {
  const pieces: { at: number; from: number; seconds: number }[] = [];
  const node = () => ({ connect: (next: unknown) => next, disconnect() {}, gain: { setValueCurveAtTime() {} } });
  const context = {
    decodeAudioData: async () => ({ duration: LENGTH }),
    createGain: node,
    createBufferSource: () => ({ ...node(), start: (at: number, from: number, seconds: number) => pieces.push({ at, from, seconds }) }),
  };
  return { pieces, bench: { context, output: node(), sources: [] } as unknown as Bench };
}

it("plays a recording without a gap, never beyond its end and never the same piece twice in a row", async () => {
  const fetched = vi.fn(async () => new Response(new ArrayBuffer(8)));
  vi.stubGlobal("fetch", fetched);
  const { pieces, bench } = listening();
  const plan = playRecording(bench, "leaves");
  plan(0, 1);
  expect(pieces, "nothing before it is there").toHaveLength(0);
  await vi.waitFor(() => {
    plan(1, 2);
    expect(pieces).toHaveLength(1);
  });
  for (let t = 2; t < 600; t++) plan(t, t + 1);
  playRecording(bench, "leaves");
  expect(fetched).toHaveBeenCalledTimes(1);
  vi.unstubAllGlobals();

  expect(pieces.length).toBeGreaterThan(25);
  pieces.forEach(({ at, from, seconds }, i) => {
    expect(from).toBeGreaterThanOrEqual(0);
    expect(from + seconds).toBeLessThanOrEqual(LENGTH);
    const next = pieces[i + 1];
    if (!next) return;
    expect(at + seconds - next.at).toBeCloseTo(4);
    expect(Math.abs(next.from - from)).toBeGreaterThan(3);
  });
});
