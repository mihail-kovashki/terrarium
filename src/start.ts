import { offers } from "./app/offers";
import { modelsAtHome } from "./app/residents";
import { peekJar } from "./app/storage";
import { showTrouble } from "./app/trouble";
import { FIRST_LANDSCAPE } from "./landscape";
import { loadGlass } from "./render/glass";
import { loadModels } from "./render/shape";
import { JAR } from "./sim/jar";

const jar = peekJar(() => window.localStorage, Date.now());
const inJar = jar?.items.flatMap(({ model }) => model ?? []).concat(modelsAtHome(jar)) ?? [];
const onOffer = offers(jar?.landscape ?? FIRST_LANDSCAPE).first.flatMap(({ models }) => models);

// What is in the jar has to be there before it is drawn. What is on offer is fetched once the jar is showing, or as soon as it is wanted.
void Promise.all([loadGlass(jar?.soil.vessel ?? JAR), loadModels(inJar)])
  .then(() => import("./main"))
  .then(({ shown }) => shown)
  .then(
    () => {
      document.querySelector("#coming")!.remove();
      return loadModels(onOffer);
    },
    (error: unknown) => {
      console.error(error);
      showTrouble();
    },
  );
