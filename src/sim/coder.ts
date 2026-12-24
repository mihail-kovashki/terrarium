/**
 * Packs whole numbers into as few bytes as it can, by guessing each bit from
 * what came before in the same place (an adaptive range coder, as in LZMA). It
 * works in whole numbers only, so every computer gets the same result.
 *
 * Whoever writes and whoever reads go through the same steps with a `Coder`: the
 * writer puts numbers in, and the reader gets them out in the same order.
 */
export interface Coder {
  /** One bit. `place` says what kind of bit it is, and bits of one kind share what is learned. */
  bit(place: string, value: number): number;
  readonly reads: boolean;
}

/** How likely a 0 is, learned quickly and slowly at once, in 65536ths. */
interface Guess {
  quick: number;
  slow: number;
  seen: number;
}

const WHOLE = 65536;
/** The largest number that goes through, and more than any that is needed. */
const MOST_BITS = 40;

function createGuesses() {
  const guesses = new Map<string, Guess>();
  return {
    /** The guess for a place, in 4096ths, never quite sure. */
    at(place: string): { guess: Guess; zero: number } {
      let guess = guesses.get(place);
      if (!guess) guesses.set(place, (guess = { quick: WHOLE / 2, slow: WHOLE / 2, seen: 0 }));
      return { guess, zero: Math.min(Math.max((guess.quick + guess.slow) >> 5, 32), 4064) };
    },
    learn(guess: Guess, bit: number): void {
      const target = bit ? 0 : WHOLE;
      guess.seen += 1;
      guess.quick += (target - guess.quick) >> Math.min(guess.seen, 4);
      guess.slow += (target - guess.slow) >> Math.min(guess.seen, 7);
    },
  };
}

const TOP = 2 ** 32;
const LOW = 2 ** 24;

export function createWriter(): Coder & { done(): number[] } {
  const guesses = createGuesses();
  const bytes: number[] = [];
  let low = 0;
  let range = TOP - 1;
  let held = 0;
  let waiting = 1;
  const shift = () => {
    if (low < 0xff000000 || low >= TOP) {
      const carry = low >= TOP ? 1 : 0;
      for (; waiting > 0; waiting--) {
        bytes.push((held + carry) & 255);
        held = 255;
      }
      held = Math.floor(low / LOW) & 255;
    }
    waiting += 1;
    low = (low % LOW) * 256;
  };
  return {
    reads: false,
    bit(place, value) {
      const { guess, zero } = guesses.at(place);
      const bound = Math.floor(range / 4096) * zero;
      if (value) {
        low += bound;
        range -= bound;
      } else range = bound;
      guesses.learn(guess, value);
      while (range < LOW) {
        range *= 256;
        shift();
      }
      return value;
    },
    done() {
      for (let i = 0; i < 5; i++) shift();
      // The first byte is always 0, and the reader takes missing ones at the end for 0.
      const result = bytes.slice(1);
      while (result.at(-1) === 0) result.pop();
      return result;
    },
  };
}

export function createReader(bytes: ArrayLike<number>): Coder {
  const guesses = createGuesses();
  let at = 0;
  let range = TOP - 1;
  let code = 0;
  const next = () => (code = (code * 256 + (bytes[at++] ?? 0)) % TOP);
  for (let i = 0; i < 4; i++) next();
  return {
    reads: true,
    bit(place) {
      const { guess, zero } = guesses.at(place);
      const bound = Math.floor(range / 4096) * zero;
      const value = code >= bound ? 1 : 0;
      if (value) {
        code -= bound;
        range -= bound;
      } else range = bound;
      guesses.learn(guess, value);
      while (range < LOW) {
        range *= 256;
        next();
      }
      return value;
    },
  };
}

/** A whole number from 0. Small ones are short. */
export function count(coder: Coder, place: string, value = 0): number {
  const size = coder.reads ? 0 : Math.floor(Math.log2(value + 1));
  let bits = 0;
  while (coder.bit(`${place}n${bits}`, bits < size ? 1 : 0)) if (++bits > MOST_BITS) throw new Error("a number is too large");
  let result = 1;
  for (let i = bits - 1; i >= 0; i--) {
    // Only the first two say anything about the ones to come.
    const kind = i === bits - 1 ? `${place}h${bits}` : i === bits - 2 ? `${place}s${bits}${result & 1}` : "any";
    result = result * 2 + (kind === "any" ? even(coder, bitOf(value + 1, i)) : coder.bit(kind, bitOf(value + 1, i)));
  }
  return result - 1;
}

/** A whole number on either side of 0. */
export function whole(coder: Coder, place: string, value = 0): number {
  const folded = count(coder, place, value < 0 ? -2 * value - 1 : 2 * value);
  return folded % 2 === 1 ? -(folded + 1) / 2 : folded / 2;
}

/** A number of 32 bits that nothing can be guessed about. */
export function seed(coder: Coder, value = 0): number {
  let result = 0;
  for (let i = 31; i >= 0; i--) result = result * 2 + even(coder, bitOf(value, i));
  return result;
}

/** A few words, in any script. */
export function text(coder: Coder, most: number, value = ""): string {
  const letters = Array.from(value, (letter) => letter.codePointAt(0)!);
  const length = count(coder, "length", letters.length);
  if (length > most) throw new Error("a text is too long");
  const result: number[] = [];
  let page = 1;
  for (let i = 0; i < length; i++) {
    const letter = letters[i] ?? 0;
    const before = page;
    page += whole(coder, `page${Math.min(before, 3)}`, Math.floor(letter / 64) - before);
    let low = 1;
    for (let bit = 5; bit >= 0; bit--) low = low * 2 + coder.bit(`letter${page}.${low}`, bitOf(letter, bit));
    result.push(page * 64 + low - 64);
  }
  if (result.some((letter) => letter < 0 || letter > 0x10ffff || (letter >= 0xd800 && letter < 0xe000))) throw new Error("a text has something else in it");
  return String.fromCodePoint(...result);
}

const bitOf = (value: number, at: number): number => Math.floor(value / 2 ** at) % 2;
/** A bit that is as likely 0 as 1. The guesses never move far from the middle, so they cost next to nothing. */
const even = (coder: Coder, value: number): number => coder.bit("even", value);
