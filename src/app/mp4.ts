/** One picture as the encoder gave it, in the order it gave them. */
export interface Coded {
  data: Uint8Array;
  /** Whether it can be shown without any before it. */
  key: boolean;
  /** Which picture of the film it is. An encoder may give a later one first. */
  index: number;
}

export interface Film {
  width: number;
  height: number;
  /** Pictures a second. */
  rate: number;
  /** H.264 brings a description of itself, and VP9 has none. */
  codec: { name: "avc1"; description: Uint8Array } | { name: "vp09"; level: number };
  /** As in a VideoColorSpace, in the numbers that files use. */
  color?: { primaries: number; transfer: number; matrix: number; full: boolean };
  pictures: readonly Coded[];
}

type Part = Uint8Array | readonly number[];

const join = (parts: readonly Part[]): Uint8Array => {
  const all = new Uint8Array(parts.reduce((sum, { length }) => sum + length, 0));
  let at = 0;
  for (const part of parts) {
    all.set(part, at);
    at += part.length;
  }
  return all;
};
const u16 = (value: number) => [(value >>> 8) & 255, value & 255];
const u32 = (value: number) => [(value >>> 24) & 255, (value >>> 16) & 255, (value >>> 8) & 255, value & 255];
const text = (value: string) => [...value].map((letter) => letter.charCodeAt(0));
const box = (name: string, ...parts: Part[]) => {
  const inside = join(parts);
  return join([u32(inside.length + 8), text(name), inside]);
};
/** A box with a version and flags. */
const full = (name: string, flags: number, ...parts: Part[]) => box(name, u32(flags), ...parts);
const none = (count: number) => new Uint8Array(count);
const AS_IT_IS = [u32(0x10000), none(12), u32(0x10000), none(12), u32(0x40000000)].flatMap((part) => [...part]);

/** Ticks for each picture. The film's clock runs at `rate` times this. */
const TICKS = 512;

/** Puts the pictures of a silent film into an MP4 file, with its contents first, so that it can start at once. */
export function mp4({ width, height, rate, codec, color, pictures }: Film): Uint8Array {
  const clock = rate * TICKS;
  const length = pictures.length * TICKS;
  // Where pictures come out of order, all are shown a little later, and the film is told to start there.
  const late = Math.max(0, ...pictures.map(({ index }, i) => i - index));
  const reordered = pictures.some(({ index }, i) => index !== i);

  const inside = codec.name === "avc1"
    ? box("avcC", codec.description)
    // Profile 0, eight bits, half the colour each way.
    : full("vpcC", 0x1000000, [0, codec.level, 0x82, color?.primaries ?? 1, color?.transfer ?? 1, color?.matrix ?? 1], u16(0));
  const picture = box(
    codec.name,
    none(6), u16(1), none(16), u16(width), u16(height), u32(0x480000), u32(0x480000), none(4), u16(1), none(32), u16(24), [255, 255],
    inside,
    ...(color ? [box("colr", text("nclx"), u16(color.primaries), u16(color.transfer), u16(color.matrix), [color.full ? 128 : 0])] : []),
  );
  const keys = pictures.flatMap(({ key }, i) => (key ? [i + 1] : []));

  const build = (start: number) => {
    const table = box(
      "stbl",
      full("stsd", 0, u32(1), picture),
      full("stts", 0, u32(1), u32(pictures.length), u32(TICKS)),
      ...(reordered ? [full("ctts", 0, u32(pictures.length), ...pictures.flatMap(({ index }, i) => [u32(1), u32((index - i + late) * TICKS)]))] : []),
      full("stss", 0, u32(keys.length), ...keys.map(u32)),
      full("stsc", 0, u32(1), u32(1), u32(pictures.length), u32(1)),
      full("stsz", 0, u32(0), u32(pictures.length), ...pictures.map(({ data }) => u32(data.length))),
      full("stco", 0, u32(1), u32(start)),
    );
    const media = box(
      "mdia",
      full("mdhd", 0, none(8), u32(clock), u32(length), u16(0x55c4), none(2)),
      full("hdlr", 0, none(4), text("vide"), none(12), text("film\0")),
      box("minf", full("vmhd", 1, none(8)), box("dinf", full("dref", 0, u32(1), full("url ", 1))), table),
    );
    return box(
      "moov",
      full("mvhd", 0, none(8), u32(clock), u32(length), u32(0x10000), u16(0x100), none(10), AS_IT_IS, none(24), u32(2)),
      box(
        "trak",
        full("tkhd", 3, none(8), u32(1), none(4), u32(length), none(16), AS_IT_IS, u32(width * 0x10000), u32(height * 0x10000)),
        ...(late ? [box("edts", full("elst", 0, u32(1), u32(length), u32(late * TICKS), u32(0x10000)))] : []),
        media,
      ),
    );
  };

  const kind = box("ftyp", text("isom"), u32(0x200), text("isomiso2mp41"), text(codec.name === "avc1" ? "avc1" : "iso6"));
  // How long the contents are does not depend on what they say.
  const start = kind.length + build(0).length + 8;
  return join([kind, build(start), box("mdat", ...pictures.map(({ data }) => data))]);
}
