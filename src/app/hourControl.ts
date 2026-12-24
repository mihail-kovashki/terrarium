export interface HourControl {
  /** The hour the light should show: the player's own, or the one on the slider. */
  hour(): number;
}

/** The hour on the player's own clock, from 0 up to 24. */
export const hourOf = (date: Date): number =>
  date.getHours() + date.getMinutes() / 60 + date.getSeconds() / 3600;

/** A slider to look at any hour of the day. It is not saved, and leaves the jar's own time alone. */
export function createHourControl(changed: () => void): HourControl {
  const find = <T extends HTMLElement>(id: string) => document.querySelector<T>(`#${id}`)!;
  const slider = find<HTMLInputElement>("hour-set");
  const shown = find<HTMLOutputElement>("hour-shown");
  const now = find<HTMLButtonElement>("hour-now");
  let set: number | undefined;

  const hour = () => {
    const at = set ?? hourOf(new Date());
    if (set === undefined) slider.value = String(at);
    now.setAttribute("aria-pressed", String(set === undefined));
    shown.value = clock(at);
    return at;
  };
  slider.addEventListener("input", () => {
    set = Number(slider.value);
    changed();
  });
  now.addEventListener("click", () => {
    set = undefined;
    changed();
  });
  find("hour").hidden = false;
  return { hour };
}

export function clock(hour: number): string {
  const minutes = Math.floor(hour * 60 + 1e-6) % 1440;
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`;
}
