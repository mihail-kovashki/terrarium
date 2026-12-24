/**
 * Shows small pictures out of the files that `npm run build` joins them into.
 * They are the same files as in `public`, one behind the other, so nothing is
 * packed twice. On the dev server, and whenever a joined file doesn't come,
 * each picture is asked for alone.
 */
type Folder = "landscapes" | "thumbs";

/** Pictures that came already, by their own address. */
const here = new Map<string, string>();
const coming = new Map<string, Promise<void>>();
const wanted = new WeakMap<Element, () => void>();

let watcher: IntersectionObserver | undefined;
/** Like a lazy picture, it is only fetched once it is about to be seen. */
const whenNear = (image: HTMLImageElement, then: () => void) => {
  watcher ??= new IntersectionObserver(
    (entries) => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue;
        watcher!.unobserve(target);
        wanted.get(target)?.();
      }
    },
    { rootMargin: "300px" },
  );
  wanted.set(image, then);
  watcher.observe(image);
};

/** Gives an image its picture, from the joined file `sheet`. */
export function showSmall(image: HTMLImageElement, folder: Folder, name: string, sheet: string): void {
  const alone = `${folder}/${name}.webp`;
  if (import.meta.env.DEV) {
    image.src = alone;
    return;
  }
  const show = () => (image.src = here.get(alone) ?? alone);
  if (here.has(alone)) show();
  else whenNear(image, () => void fetchSheet(folder, sheet).then(show));
}

function fetchSheet(folder: Folder, sheet: string): Promise<void> {
  const address = `${folder}/joined/${sheet}.bin`;
  let one = coming.get(address);
  if (!one) coming.set(address, (one = take(folder, address)));
  return one;
}

/** Never fails. What did not come is then asked for alone. */
async function take(folder: Folder, address: string): Promise<void> {
  try {
    const answer = await fetch(address);
    if (!answer.ok) throw new Error(String(answer.status));
    for (const { name, picture } of split(await answer.arrayBuffer())) {
      const alone = `${folder}/${name}.webp`;
      if (!here.has(alone)) here.set(alone, URL.createObjectURL(new Blob([picture], { type: "image/webp" })));
    }
  } catch (error) {
    console.warn(`${address} did not come, so its pictures come one by one.`, error);
  }
}

/** A joined file begins with the length of its list in four bytes. The list has the name and length of each picture, and then they follow. */
export function split(file: ArrayBuffer): { name: string; picture: ArrayBuffer }[] {
  const start = 4 + new DataView(file).getUint32(0, true);
  const list = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, start - 4))) as [name: string, length: number][];
  let at = start;
  return list.map(([name, length]) => ({ name, picture: file.slice(at, (at += length)) }));
}
