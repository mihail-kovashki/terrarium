import { receive } from "./app/arrival";
import { offers } from "./app/offers";
import { modelsAtHome } from "./app/residents";
import { peekJar } from "./app/storage";
import { loadAgain, showTrouble, started } from "./app/trouble";
import { FIRST_LANDSCAPE } from "./landscape";
import { loadGlass } from "./render/glass";
import { loadModels } from "./render/shape";
import { JAR } from "./sim/jar";

const load = async () => {
  // Somebody may have sent a jar with the link. Otherwise it is the one that was here last.
  const gift = await receive();
  const jar = gift?.gift.state ?? peekJar(() => window.localStorage, Date.now());
  const inJar = jar?.items.flatMap(({ model }) => model ?? []).concat(modelsAtHome(jar)) ?? [];
  // What is in the jar has to be there before it is drawn. What is on offer is fetched once the jar is showing, or as soon as it is wanted.
  await Promise.all([loadGlass(jar?.soil.vessel ?? JAR), loadModels(inJar)]);
  const main = await import("./main").catch((error: unknown) => {
    if (!loadAgain()) throw error;
  });
  // The page is about to go.
  if (!main) return undefined;
  started();
  return offers(jar?.landscape ?? FIRST_LANDSCAPE).first.flatMap(({ models }) => models);
};

void load().then(
  async (onOffer) => {
    if (!onOffer) return;
    document.querySelector("#coming")!.remove();
    try {
      await loadModels(onOffer);
    } finally {
      // Small parts that are needed later. A page can stay open for days, and after an update they could no longer be fetched.
      await Promise.allSettled([import("./app/gift"), import("./app/filmBar")]);
    }
  },
  (error: unknown) => {
    console.error(error);
    showTrouble();
  },
);
