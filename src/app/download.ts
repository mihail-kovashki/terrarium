/** Saves a file to the player's downloads. */
export function download(name: string, content: Blob): void {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(content);
  link.download = name;
  link.click();
  // Some browsers start reading only after the click has been dealt with.
  window.setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}

/**
 * On an iPhone or iPad a download ends up among files, and only the sheet for
 * sharing can put a picture with the others. Elsewhere downloads are found.
 */
export const sharesPictures = (file: File): boolean =>
  "GestureEvent" in window && navigator.maxTouchPoints > 0 && (navigator.canShare?.({ files: [file] }) ?? false);

/** Opens the sheet for sharing. It only opens soon after a press, so this says whether it did. */
export async function share(file: File): Promise<"open" | "late" | "failed"> {
  try {
    await navigator.share({ files: [file] });
    return "open";
  } catch (error) {
    const name = error instanceof DOMException ? error.name : "";
    // Somebody who changes their mind has done nothing wrong.
    if (name === "AbortError") return "open";
    return name === "NotAllowedError" ? "late" : "failed";
  }
}
