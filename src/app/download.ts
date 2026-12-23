/** Saves a file to the player's downloads. */
export function download(name: string, content: Blob): void {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(content);
  link.download = name;
  link.click();
  // Some browsers start reading only after the click has been dealt with.
  window.setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}
