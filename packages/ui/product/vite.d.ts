import type { Plugin } from "vite";

/**
 * Makes `@stylos/ui/tokens.css` from the project of the product: the revision in
 * `stylos.lock.json`, which `npx stylos init` and `npx stylos pull` write.
 */
export function stylos(): Plugin;
