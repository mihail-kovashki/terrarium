/** The one thing the simulation asks of the build: a folder's modules by path. Vite and Vitest both have it. */
interface ImportMeta {
  glob<T>(pattern: string, options: { eager: true }): Record<string, T>;
}
