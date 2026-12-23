import { offers } from "./app/offers";
import { peekJar } from "./app/storage";
import { FIRST_LANDSCAPE } from "./landscape";
import { loadGlass } from "./render/glass";
import { loadModels } from "./render/shape";
import { JAR } from "./sim/jar";

const jar = peekJar(() => window.localStorage, Date.now());
const inJar = jar?.items.flatMap(({ model }) => model ?? []) ?? [];
const onOffer = offers(jar?.landscape ?? FIRST_LANDSCAPE).first.flatMap(({ models }) => models);

// Models have to be there before the first item is drawn. The rest follow once the jar is showing.
void Promise.all([loadGlass(jar?.soil.vessel ?? JAR), loadModels([...inJar, ...onOffer])]).then(() => import("./main"));
