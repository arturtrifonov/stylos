// Optional Chrome check against the built editor. Always use a temporary project store.
import assert from "node:assert/strict";
import { once } from "node:events";
import { createRequire } from "node:module";
import { mkdtempSync, rmSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openStudio } from "../../apps/studio/local.mjs";
import { studioServer } from "../../apps/studio/http.mjs";
import { measure } from "./measure.mjs";
import { checkGeometry } from "./geometry.mjs";
import { checkColors } from "./colors.mjs";
import { checkHistory } from "./history.mjs";
import { checkConnect } from "./connect.mjs";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const directory = mkdtempSync(join(tmpdir(), "studio-preview-"));
const store = await openStudio(directory);
const server = studioServer(store);
const copy = store.create({ name: "Acme" });
server.listen(0, "127.0.0.1");
await once(server, "listening");
const url = "http://127.0.0.1:" + server.address().port;
let browser;
try {
  browser = await chromium.launch({ channel: "chrome" });
  const errors = [];
  const page = await browser.newPage({ viewport: { width: 1360, height: 900 }, reducedMotion: "reduce" });
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", event => { if (event.type() === "error") errors.push(event.text()); });
  page.setDefaultTimeout(5000);
  const pin = JSON.parse(readFileSync(new URL("../../apps/studio/stylos.lock.json", import.meta.url)));
  await page.goto(url);
  await page.getByText("Studio UI · Stylos r" + pin.revision + " · v" + pin.system.version).waitFor();
  await page.locator('.project[href="#/stylos"]').click();
  const frame = page.frameLocator("iframe");
  const button = name => page.getByRole("button", { name, exact: true });
  const click = name => button(name).click();
  const email = frame.locator("input[type=email]");
  const select = frame.locator("form .stylos-select-trigger");
  const options = frame.getByRole("listbox");
  const css = () => frame.locator("head style").last().textContent();
  const artifacts = join(directory, "artifacts");
  const published = readFileSync(join(artifacts, readdirSync(artifacts)[0], "published/1/tokens.css"), "utf8");
  await email.waitFor();
  assert.ok(await css() === published, "Initial preview must match the generated library");
  // Check real editor controls as well as root tokens. The selected project can
  // change colour, drop sizes and switch theme without styling its editor.
  const appearance = () => page.locator(".top").evaluate(header => {
    const action = getComputedStyle(header.querySelector(".stylos-button"));
    const mark = getComputedStyle(header.querySelector(".brand"));
    const section = getComputedStyle(header.querySelector(".areas [aria-pressed=true]"));
    return [action.height, action.backgroundColor, action.borderRadius, mark.backgroundColor, section.color, section.backgroundColor];
  });
  const initial = await appearance();
  assert.ok(initial.every(value => value && value !== "rgba(0, 0, 0, 0)"));
  if (process.argv.includes("--bench")) await measure(page, browser.version());
  await email.fill("design@example.org");
  await select.press("ArrowDown");
  await options.waitFor();
  await click("46 px");
  await page.waitForFunction(() => document.querySelector("iframe").contentDocument
    .querySelector("form .stylos-button").offsetHeight === 46);
  await page.locator(".status").filter({hasText: /Saved/}).waitFor();
  assert.deepEqual(await appearance(), initial, "draft geometry changed the editor");
  for (const width of [1360, 1024]) {
    await page.setViewportSize({ width, height: 900 });
    for (const mode of ["compact", "spacious", "regular"]) {
      await click(mode);
      await page.waitForFunction(mode => {
        const doc = document.querySelector("iframe").contentDocument;
        const field = doc.querySelector(".stylos-select-field").getBoundingClientRect();
        const panel = doc.querySelector(".stylos-dropdown").getBoundingClientRect();
        return doc.body.dataset.density === mode && Math.abs(field.left - panel.left) < 2 &&
          Math.abs(field.width - panel.width) < 2 && panel.top >= field.bottom - 1 &&
          panel.top < field.bottom + 24 && doc.documentElement.scrollWidth <= doc.documentElement.clientWidth;
      }, mode);
      assert.equal(await select.getAttribute("aria-expanded"), "true");
    }
  }
  await options.press("Escape");
  await options.waitFor({ state: "hidden" });
  await select.click();
  await frame.getByRole("option", { name: "Viewer" }).click();
  await click("Corners");
  await click("dark theme");
  await click("Published r1");
  await frame.locator("html[data-theme=dark]").waitFor();
  assert.deepEqual(await appearance(), initial, "preview theme or publication changed the editor");
  assert.ok(await css() === published, "Published preview must use the immutable inputs");
  assert.ok(await page.locator("#setting").isDisabled());
  await click("Toolbar");
  await frame.getByRole("textbox", { name: "Search members" }).fill("Alex");
  assert.equal(await frame.locator("main > ul > li").count(), 1);
  await click("Components");
  await frame.locator(".matrix").waitFor();
  assert.equal(await frame.locator(".row .stylos-select").count(), 5);
  await frame.getByText("Disabled", { exact: true }).click();
  assert.equal(await frame.locator(".row .stylos-button:disabled").count(), 5);
  await click("Draft");
  await click("Team");
  await email.waitFor();
  assert.equal(await email.inputValue(), "design@example.org");
  assert.match(await select.textContent(), /Viewer/);
  assert.equal(await frame.locator("form .stylos-button").evaluate(el => el.offsetHeight), 46);
  await frame.getByRole("button", { name: "Invite", exact: true }).click();
  await frame.getByText("design@example.org", { exact: true }).waitFor();
  await email.fill("design@example.org");
  await frame.getByText("Already on the team").waitFor();
  await click("Toolbar");
  await frame.locator("main > ul > li").first().waitFor();
  assert.equal(await frame.locator("main > ul > li").count(), 1);
  await click("Team");
  await email.waitFor();
  await page.goto(url + "/#/" + copy.id);
  await page.getByText("Unpublished", { exact: true }).waitFor();
  assert.equal(await email.inputValue(), "");
  assert.equal(await button("Published r1").count(), 0);
  await page.goto(url + "/#/stylos");
  await button("Published r1").waitFor();
  assert.equal(await email.inputValue(), "design@example.org");
  await frame.getByText("Already on the team").waitFor();
  await email.fill("other@example.org");
  await frame.getByText("Already on the team").waitFor({ state: "hidden" });
  await click("Maximize preview");
  await click("Minimize preview");
  assert.equal(await email.inputValue(), "other@example.org");
  assert.equal(store.get("stylos").version, 1);
  assert.equal(store.get(copy.id).version, 0);
  await checkConnect(page, url, store);
  await checkGeometry(page, frame);
  await checkColors(page, store);
  await checkHistory(page, url, store, copy.id);
  await page.goto(url + "/#/stylos");
  await button("Foundations").waitFor();
  await click("Foundations");
  assert.deepEqual(await appearance(), initial, "editing and publishing changed the installed editor");
  assert.deepEqual(errors, []);
  console.log("Studio preview passed at 1360 and 1024 px");
} finally {
  await browser?.close();
  server.close();
  store.close();
  rmSync(directory, { recursive: true, force: true });
}
