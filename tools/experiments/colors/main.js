import { registerIcons } from "@stylos/ui";
import edit from "@stylos/ui/icons/edit";
import { mount } from "svelte";
import "@stylos/ui/fonts.css";
import "@stylos/ui/tokens.css";
import "../../../apps/studio/src/studio.css";
import "../../../apps/studio/src/icons.js";
import "./colors.css";
import Editor from "./Editor.svelte";

registerIcons(edit);
const props = await fetch("./sample.json").then(response => response.json());
mount(Editor, { target: document.getElementById("app"), props });
