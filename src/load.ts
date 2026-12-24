import { receive } from "./app/arrival";
import { askedHow } from "./app/beginning";
import { offers } from "./app/offers";
import { pictured } from "./app/planting";
import { modelsAtHome } from "./app/residents";
import { peekJar } from "./app/storage";
import { fetched } from "./app/trouble";
import { FIRST_LANDSCAPE } from "./landscape";
import { loadGlass } from "./render/glass";
import { rehearseRoom } from "./render/rehearse";
import { loadModels } from "./render/shape";
import { JAR } from "./sim/jar";

/** Gets the game, and resolves once the jar can be seen. */
export async function load(): Promise<void> {
  // Somebody may have sent a jar with the link. Otherwise it is the one that was here last.
  const gift = await receive();
  const jar = gift?.gift.state ?? peekJar(() => window.localStorage, Date.now());
  const inJar = jar?.items.flatMap(({ model }) => model ?? []).concat(modelsAtHome(jar)) ?? [];
  // What is in the jar has to be there before it is drawn. What is on offer is fetched once the jar is showing, or as soon as it is wanted.
  await Promise.all([
    loadGlass(jar?.soil.vessel ?? JAR),
    loadModels(inJar),
    rehearseRoom(document.querySelector<HTMLCanvasElement>("#scene")!),
  ]);
  const { shown } = await fetched(import("./main"));
  // Most will want the planted jar, so its models are fetched while the question is on the screen.
  if (askedHow()) void pictured(FIRST_LANDSCAPE).load();
  await shown;
  // Small parts that are needed later. A page can stay open for days, and after an update they could no longer be fetched.
  void Promise.allSettled([import("./app/gift"), import("./app/filmBar")]);
  void loadModels(offers(jar?.landscape ?? FIRST_LANDSCAPE).first.flatMap(({ models }) => models));
}
