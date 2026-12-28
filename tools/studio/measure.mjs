import assert from "node:assert/strict";
import { build } from "vite";
import { join } from "node:path";
import { summary } from "../engine/benchmark.mjs";

// Chrome can paint both frames together. Count the first paint after the example CSS changes.
// Only dispatch input, never change: these samples must not write a draft.
async function paint(page, open) {
  const cdp = await page.context().newCDPSession(page);
  const events = [];
  cdp.on("Tracing.dataCollected", batch => events.push(...batch.value.filter(event =>
    ["studio-input", "studio-style", "Paint"].includes(event.name))));
  const done = new Promise(resolve => cdp.once("Tracing.tracingComplete", resolve));
  await cdp.send("Tracing.start", { categories: "devtools.timeline,blink.user_timing" });
  await page.evaluate(async () => {
    const input = document.querySelector("#setting");
    const doc = document.querySelector("iframe").contentDocument;
    const observer = new MutationObserver(() => performance.mark("studio-style"));
    observer.observe([...doc.head.querySelectorAll("style")].at(-1), { childList: true });
    const target = doc.querySelector("form .stylos-button");
    const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
    for (let i = 0; i < 60; i++) {
      const height = i % 2 ? 40 : 44;
      await frame();
      input.value = String(height);
      performance.mark("studio-input");
      input.dispatchEvent(new Event("input", { bubbles: true }));
      for (let n = 0; target.offsetHeight !== height; n++) {
        if (n > 30) throw new Error("Missing geometry update");
        await frame();
      }
      await frame();
    }
    observer.disconnect();
  });
  await cdp.send("Tracing.end");
  await done;
  await cdp.detach();
  const times = [];
  let start, applied;
  for (const event of events.sort((a, b) => a.ts - b.ts)) {
    if (event.name === "studio-input") start = event.ts;
    else if (event.name === "studio-style") applied = event.ts;
    else if (start && applied >= start) {
      times.push((event.ts + event.dur - start) / 1000);
      start = undefined;
    }
  }
  assert.equal(times.length, 60);
  assert.equal(await page.frameLocator("iframe").locator(".stylos-select-trigger").getAttribute("aria-expanded"), String(open));
  return summary(times.slice(10));
}

export async function measure(page, version) {
  const select = page.frameLocator("iframe").locator(".stylos-select-trigger");
  console.log("Chrome", version, "Scale input to iframe paint (ms)", await paint(page, false));
  await select.click();
  await page.frameLocator("iframe").getByRole("listbox").waitFor();
  console.log("Open list (ms)", await paint(page, true));
  const [{ output: [chunk] }] = await build({
    configFile: false, logLevel: "silent",
    build: { write: false, lib: {
      entry: join(import.meta.dirname, "experiment.mjs"), formats: ["iife"], name: "Experiment",
    } },
  });
  console.log("Palette on Team (ms)", await page.evaluate(chunk.code + "\nExperiment.run()"));
  await page.reload();
  await select.waitFor();
}
