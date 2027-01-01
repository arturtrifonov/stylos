import assert from "node:assert/strict";
import { preview } from "vite";

const click = (page, name) => page.getByRole("button", { name, exact: true }).click();

export function editor(page) {
  const press = name => click(page, name);
  const closed = () => page.locator("dialog[open]").waitFor({ state: "hidden" });
  const frame = page.frameLocator("iframe");
  return {
    async publish(title) {
      await press("Save revision");
      await page.locator('dialog[open] input[name="title"]').fill(title);
      await press("Save and publish");
      await press("Confirm publication");
      await closed();
      await press("Foundations");
    },
    async edit() {
      await press("46 px");
      await press("Spacing");
      await press("Spacing +2");
      await press("Corners");
      await press("10 px");
      await press("Families");
      await press("Button");
      await page.getByRole("switch", { name: "Round", exact: true }).click();
      await press("Foundations");
      await press("Colors");
      await press("Semantic");
      await page.getByLabel("Edit both themes").check();
      await press("Choose palette row for Primary");
      await page.locator(".row-picker").getByText("Green", { exact: true }).click();
      await press("Scale");
      await page.locator(".status").filter({ hasText: /Saved/ }).waitFor();
    },
    async rollback() {
      await press("History");
      await page.locator(".timeline .row").filter({ has: page.getByText("r1", { exact: true }) }).click();
      await press("Republish");
      await press("Confirm republish");
      await closed();
      await press("Foundations");
    },
    async inspect(revision) {
      await press(revision ? "Published r" + revision : "Draft");
      const result = await measure(page, frame);
      await press("Draft");
      return result;
    },
  };
}

export async function inspectProduct(browser, directory) {
  const server = await preview({ root: directory, logLevel: "warn", preview: { host: "127.0.0.1", port: 0 } });
  const page = await browser.newPage({ reducedMotion: "reduce" });
  try {
    await page.goto("http://127.0.0.1:" + server.httpServer.address().port);
    const values = await measure(page, page);
    await page.locator("input[type=email]").fill("demo@example.org");
    await click(page, "Invite");
    await page.getByText("demo@example.org, Editor").waitFor();
    return values;
  } finally {
    await page.close();
    await server.close();
  }
}

async function measure(page, form) {
  const result = {};
  const button = form.locator('form button[type="submit"].stylos-button');
  const list = form.locator(".stylos-dropdown");
  const trigger = form.locator("form .stylos-select-trigger");
  for (const theme of ["light", "dark"]) {
    if (form !== page) await click(page, theme + " theme");
    else if (theme === "dark") await click(page, "Dark theme");
    await form.locator("html[data-theme=" + theme + "]").waitFor();
    await page.mouse.move(0, 0);
    await button.waitFor();
    const values = await button.evaluate(node => {
      // Read the rounded input and trigger inside the rectangular field wrappers.
      const shape = el => [el.getBoundingClientRect().height, parseFloat(getComputedStyle(el).borderTopLeftRadius)];
      const style = getComputedStyle(node);
      node.getAnimations().forEach(animation => animation.finish());
      return {
        button: shape(node), padding: parseFloat(style.paddingRight),
        background: style.backgroundColor, icon: node.querySelector(".stylos-icon").getBoundingClientRect().width,
        input: shape(document.querySelector("form .stylos-input-text-field > input")),
        select: shape(document.querySelector("form .stylos-select-trigger")),
      };
    });
    await button.hover();
    values.hover = await button.evaluate(node => {
      node.getAnimations().forEach(animation => animation.finish());
      return getComputedStyle(node).backgroundColor;
    });
    assert.notEqual(values.hover, values.background);
    await trigger.click();
    await list.waitFor();
    values.dropdown = await list.evaluate(node => parseFloat(getComputedStyle(node).borderTopLeftRadius));
    await page.keyboard.press("Escape");
    await list.waitFor({ state: "hidden" });
    result[theme] = values;
  }
  if (form !== page) await click(page, "light theme");
  return result;
}
