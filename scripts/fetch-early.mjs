/** What the first question needs. `tests/beginning.test.ts` has the same list. */
const EARLY = ["app/beginning", "app/kept", "app/release", "app/trouble", "app/waiting", "firstLandscape"].map((file) => `/src/${file}.ts`);
export const isEarly = (id) => id.includes("vite/preload-helper") || EARLY.some((file) => id.endsWith(file));

/**
 * The page begins with a small script that can already ask the first question, and only that one fetches the
 * game. So that nobody else waits longer for it, the page tells the browser at once what is coming.
 */
export function fetchEarly() {
  return {
    name: "fetch-early",
    transformIndexHtml: {
      order: "post",
      handler(html, { bundle, filename }) {
        if (!bundle || !filename.endsWith("index.html")) return;
        const chunks = Object.values(bundle).filter(({ type }) => type === "chunk");
        const wanted = new Set();
        const add = (name) => {
          if (wanted.has(name) || !bundle[name]) return;
          wanted.add(name);
          bundle[name].imports.forEach(add);
        };
        for (const name of ["load", "main"]) {
          const chunk = chunks.find(({ moduleIds }) => moduleIds.some((id) => id.endsWith(`/src/${name}.ts`) && !id.includes("/bonsai/")));
          if (!chunk) throw new Error(`There is no ${name} to fetch early`);
          if (chunk.isEntry) throw new Error(`${name} is fetched with the first question`);
          add(chunk.fileName);
        }
        // What the first question needs goes before them.
        return [...wanted].filter((name) => !html.includes(name)).map((name) => ({ tag: "link", attrs: { rel: "modulepreload", crossorigin: true, fetchpriority: "low", href: `./${name}` }, injectTo: "head" }));
      },
    },
  };
}
