import type { Landscape } from "../landscape";

/** One jar in the row, with what stands under it. */
export interface Panel {
  title: string;
  line: string;
  /** The landscape in the light of the picture. */
  look: Landscape;
  /** The jar by itself, with nothing behind it. */
  jar: HTMLImageElement;
}

/** In pixels. */
const CARD = { wide: 480, tallest: 560, round: 18 };
/** Free space over a jar and under it, as a part of the card. */
const AROUND = 0.08;
const ROOM = { gap: 28, edge: 48, top: 108, words: 128 };
const PAPER = "#f6f1e6";
const INK = "#4b4a3f";
const FAINT = "#77746a";
const FONT = 'ui-rounded, "SF Pro Rounded", system-ui, sans-serif';

/** Breaks a sentence into lines that are no wider than this. */
function linesOf(ink: CanvasRenderingContext2D, text: string, wide: number): string[] {
  const lines: string[] = [];
  for (const word of text.split(/\s+/)) {
    const longer = lines.length > 0 ? `${lines.at(-1)} ${word}` : word;
    if (lines.length > 0 && ink.measureText(longer).width <= wide) lines[lines.length - 1] = longer;
    else lines.push(word);
  }
  return lines;
}

/** The whole story as one picture, on paper: the jars side by side at the same scale, and one line under each. On a tall screen, four stand two by two. */
export function drawStory(name: string, panels: readonly Panel[], isTall: boolean): HTMLCanvasElement {
  const across = isTall ? Math.min(panels.length, 2) : panels.length;
  const scale = Math.min(...panels.map(({ jar }) => Math.min(CARD.wide / jar.naturalWidth, (CARD.tallest * (1 - AROUND)) / jar.naturalHeight)));
  // A low bowl gets a low card.
  const cardTall = Math.round((Math.max(...panels.map(({ jar }) => jar.naturalHeight)) * scale) / (1 - AROUND));
  const sheet = document.createElement("canvas");
  sheet.width = across * (CARD.wide + ROOM.gap) - ROOM.gap + 2 * ROOM.edge;
  sheet.height = ROOM.top + Math.ceil(panels.length / across) * (cardTall + ROOM.words) + ROOM.edge / 2;
  const ink = sheet.getContext("2d")!;
  ink.fillStyle = PAPER;
  ink.fillRect(0, 0, sheet.width, sheet.height);
  ink.textBaseline = "alphabetic";
  ink.fillStyle = INK;
  ink.font = `600 38px ${FONT}`;
  ink.fillText(name, ROOM.edge, 70, sheet.width - 2 * ROOM.edge);
  panels.forEach(({ title, line, look, jar }, i) => {
    const left = ROOM.edge + (i % across) * (CARD.wide + ROOM.gap);
    const top = ROOM.top + Math.floor(i / across) * (cardTall + ROOM.words);
    ink.save();
    ink.beginPath();
    ink.roundRect(left, top, CARD.wide, cardTall, CARD.round);
    ink.clip();
    const { backdrop } = look;
    const behind = ink.createLinearGradient(0, top, 0, top + cardTall);
    behind.addColorStop(0, typeof backdrop === "string" ? backdrop : backdrop.top);
    behind.addColorStop(1, typeof backdrop === "string" ? backdrop : backdrop.bottom);
    ink.fillStyle = behind;
    ink.fillRect(left, top, CARD.wide, cardTall);
    const [wide, tall] = [jar.naturalWidth * scale, jar.naturalHeight * scale];
    const foot = top + cardTall * 0.975;
    // What it stands on, as a soft shade.
    ink.translate(left + CARD.wide / 2, foot - tall * 0.06);
    ink.scale(1, 0.13);
    const shade = ink.createRadialGradient(0, 0, 0, 0, 0, wide * 0.5);
    shade.addColorStop(0, "#2a221866");
    shade.addColorStop(1, "#2a221800");
    ink.fillStyle = shade;
    ink.fillRect(-wide, -wide, 2 * wide, 2 * wide);
    ink.restore();
    ink.drawImage(jar, left + (CARD.wide - wide) / 2, foot - tall, wide, tall);
    ink.fillStyle = INK;
    ink.font = `600 24px ${FONT}`;
    ink.fillText(title, left + 4, top + cardTall + 40);
    ink.fillStyle = FAINT;
    ink.font = `400 20px ${FONT}`;
    linesOf(ink, line, CARD.wide - 8).slice(0, 2).forEach((text, row) => ink.fillText(text, left + 4, top + cardTall + 72 + row * 27));
  });
  return sheet;
}
