import { modelsSaved } from "./app/models";
import { modelsFor, offers } from "./app/offers";
import { loadModels } from "./render/shape";

// Models have to be there before the first item is drawn. The rest follow once the jar is showing.
void loadModels([...new Set([...modelsSaved(), ...offers().first.flatMap(modelsFor)])]).then(
  () => import("./main"),
);
