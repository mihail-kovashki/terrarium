type Weights = readonly [number, number, number, number, number, number, number, number, number];

const mixed = (from: Weights, to: Weights, t: number) => from.map((value, i) => value + (to[i]! - value) * t) as unknown as Weights;

const SAME: Weights = [1, 0, 0, 0, 1, 0, 0, 0, 1];
const GREY: Weights = [0.213, 0.715, 0.072, 0.213, 0.715, 0.072, 0.213, 0.715, 0.072];
const SEPIA: Weights = [0.393, 0.769, 0.189, 0.349, 0.686, 0.168, 0.272, 0.534, 0.131];

/** Each gives how the three colours mix, and what is added to all of them. */
const STEPS: Record<string, (amount: number) => { weights: Weights; plus: number }> = {
  saturate: (amount) => ({ weights: mixed(GREY, SAME, amount), plus: 0 }),
  sepia: (amount) => ({ weights: mixed(SAME, SEPIA, amount), plus: 0 }),
  brightness: (amount) => ({ weights: mixed([0, 0, 0, 0, 0, 0, 0, 0, 0], SAME, amount), plus: 0 }),
  contrast: (amount) => ({ weights: mixed([0, 0, 0, 0, 0, 0, 0, 0, 0], SAME, amount), plus: 127.5 * (1 - amount) }),
};

/**
 * Does to the pixels of a picture what a CSS filter does to the page, for
 * browsers whose canvas has no filters. It knows the ones in `STEPS` and leaves
 * out any other.
 */
export function tint({ data }: { data: Uint8ClampedArray }, filter: string): void {
  const steps = [...filter.matchAll(/([a-z-]+)\(([\d.]+)\)/g)].flatMap(([, name, amount]) => STEPS[name!]?.(Number(amount)) ?? []);
  if (steps.length === 0) return;
  const within = (value: number) => Math.min(Math.max(value, 0), 255);
  for (let i = 0; i < data.length; i += 4) {
    let [r, g, b] = [data[i]!, data[i + 1]!, data[i + 2]!];
    for (const { weights: w, plus } of steps) {
      const [x, y, z] = [r, g, b];
      r = within(w[0] * x + w[1] * y + w[2] * z + plus);
      g = within(w[3] * x + w[4] * y + w[5] * z + plus);
      b = within(w[6] * x + w[7] * y + w[8] * z + plus);
    }
    data[i] = r;
    data[i + 1] = g;
    data[i + 2] = b;
  }
}
