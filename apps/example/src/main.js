import { mount } from "svelte";
import "@stylos/ui/tokens.css";
import "@stylos/ui/fonts.css";
import "@stylos/ui/text.css";
import "./app.css";
import App from "./App.svelte";

export default mount(App, { target: document.getElementById("app") });
