import { defineConfig } from "vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { stylos } from "@stylos/ui/vite";
import connection from "./stylos.json" with { type: "json" };
import lock from "./stylos.lock.json" with { type: "json" };

// Studio consumes the hosted default project even when running against a fresh local store.
// The shared plugin checks the revision schema and the exact installed generator build.
if (connection.projectId !== "stylos" || lock.projectId !== connection.projectId) {
  throw new Error("The Studio editor requires a published revision of the Stylos project.");
}
const sizes = lock.configuration?.scale?.sizes;
if (sizes && (!sizes.includes("small") || !sizes.includes("medium"))) {
  throw new Error("Studio uses Small and Medium controls. Select a Stylos publication with both sizes.");
}

export default defineConfig({
  base: "./",
  plugins: [stylos(), svelte()],
  define: { __EDITOR_REVISION__: JSON.stringify(lock.revision) },
  build: { rollupOptions: { input: ["index.html", "preview.html"] } },
});
