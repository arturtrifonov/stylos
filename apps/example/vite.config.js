import { defineConfig } from "vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { stylos } from "@stylos/ui/vite";

export default defineConfig({ plugins: [stylos(), svelte()] });
