const NAMES: Record<string, string> = { "⌘": "Ctrl", "⇧": "Shift", "⌥": "Alt", "⌫": "Delete" };

export const onMac = (): boolean => /Mac|iPhone|iPad|iPod/.test(navigator.platform);

/** Keys are written down as on a Mac. Everywhere else they have names: "⇧⌘Z" is "Ctrl+Shift+Z", and "⇧ drag" is "Shift drag". */
export function keyNames(text: string, mac = onMac()): string {
  if (mac) return text;
  return text
    .replaceAll("⇧⌘", "⌘⇧")
    .replace(/[⌘⇧⌥⌫](?=[^\s,)])/g, (key) => `${NAMES[key]}+`)
    .replace(/[⌘⇧⌥⌫]/g, (key) => NAMES[key]!);
}
