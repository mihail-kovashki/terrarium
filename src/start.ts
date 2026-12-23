import { modelsNeeded } from "./app/models";
import { loadModels } from "./render/shape";

// Models have to be there before the first item is drawn.
void loadModels(modelsNeeded()).then(() => import("./main"));
