import { modelsFor, offers } from "./app/offers";
import { peekJar } from "./app/storage";
import { loadGlass } from "./render/glass";
import { loadModels } from "./render/shape";
import { FIRST_LANDSCAPE } from "./sim/landscapes";

const jar = peekJar(() => window.localStorage, Date.now());
const inJar = jar?.items.flatMap(({ model }) => model ?? []) ?? [];
const onOffer = offers(jar?.landscape ?? FIRST_LANDSCAPE).first.flatMap(modelsFor);

// Models have to be there before the first item is drawn. The rest follow once the jar is showing.
void Promise.all([loadGlass(), loadModels([...inJar, ...onOffer])]).then(() => import("./main"));
