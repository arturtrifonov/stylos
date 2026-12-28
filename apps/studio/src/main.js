import { mount } from "svelte";
import "@stylos/ui/fonts.css";
import "@stylos/ui/tokens.css";
import "./studio.css";
import App from "./App.svelte";

mount(App, { target: document.getElementById("app") });
