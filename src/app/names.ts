const KEY = "terrarium.names";

function names(): Record<string, string> {
  try {
    const kept: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? "{}");
    return typeof kept === "object" && kept !== null ? (kept as Record<string, string>) : {};
  } catch {
    return {};
  }
}

/** The name the player gave the jar with this seed, or nothing. It is kept in this browser and not in the save. */
export const nameOfJar = (seed: number): string => names()[seed] ?? "";

export function renameJar(seed: number, name: string): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ ...names(), [seed]: name }));
  } catch {
    // It holds as long as it is on the screen.
  }
}
