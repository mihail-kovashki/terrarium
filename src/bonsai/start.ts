import { loadModels } from "../render/shape";
import { STONE } from "./scene";

// The stone first, because the tray is laid out around it.
void loadModels([STONE]).then(() => import("./main"));
