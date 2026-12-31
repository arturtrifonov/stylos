import assert from "node:assert/strict";

// Continue the isolated workspace check on the built editor with the original
// publication still available. Nothing here writes to a user's Studio.
export async function checkGeometry(page, frame) {
  const button = name => page.getByRole("button", { name, exact: true });
  const click = name => button(name).click();
  const pressed = async name => assert.equal(await button(name).getAttribute("aria-pressed"), "true", name);
  const toggle = name => page.getByRole("switch", { name, exact: true });
  const css = (selector, property) => frame.locator(selector).evaluate((el, key) => getComputedStyle(el)[key], property);
  const cells = label => page.getByRole("rowheader", { name: label, exact: true })
    .locator("..").getByRole("cell").allTextContents();
  const rows = async expected => {
    await frame.locator(".row strong").first().waitFor();
    assert.deepEqual(await frame.locator(".row strong").allTextContents(), expected);
    assert.equal(await frame.locator(".stylos-tag").count(), expected.length);
    assert.equal(await frame.locator(".stylos-tag-interactive").count(), expected.length);
  };
  const fits = async () => {
    for (const root of [page, frame]) {
      assert.ok(await root.locator("html").evaluate(el => el.scrollWidth <= el.clientWidth), "Horizontal overflow");
    }
  };

  await click("Scale");
  await click("40 px");
  await click("Components");
  await frame.getByText("Default", { exact: true }).click();
  assert.ok(await button("M").isDisabled());
  await pressed("100%");
  assert.equal(await button("Original").count(), 0);
  assert.deepEqual(await cells("Object"), ["24", "32", "40", "48", "56"]);
  await page.getByRole("radio", { name: "Small", exact: true }).check();
  assert.deepEqual(await cells("Object"), ["28", "34", "40", "46", "52"]);
  const checkScale = async expected => {
    assert.deepEqual(await cells("Object"), expected.map(String));
    const buttons = frame.locator(".row .stylos-button");
    assert.deepEqual(await buttons.evaluateAll(items => items.map(el => el.getBoundingClientRect().height)), expected);
  };
  await click("48 px");
  await checkScale([32, 40, 48, 56, 64]);
  await page.getByRole("radio", { name: "Large", exact: true }).check();
  await checkScale([28, 38, 48, 58, 68]);
  await click("spacious");
  await checkScale([38, 48, 58, 68, 78]);
  await click("32 px");
  await click("compact");
  await checkScale([20, 22, 26, 32, 38]);
  await page.getByRole("radio", { name: "Small", exact: true }).check();
  await checkScale([20, 24, 28, 32, 36]);
  await click("regular");
  await click("40 px");
  await page.getByRole("radio", { name: "Large", exact: true }).check();
  for (const name of ["XS", "XL"]) await click(name);
  await rows(["S", "M", "L"]);
  assert.deepEqual(await cells("Object"), ["32", "40", "48"]);
  for (const name of ["S", "L"]) await click(name);
  await rows(["M"]);
  for (const [option, value] of [["90%", "20"], ["100%", "22"], ["110%", "24"], ["100%", "22"]]) {
    await click(option);
    assert.deepEqual(await cells("Object icon"), [value]);
  }
  for (const name of ["XS", "XL"]) await click(name);
  await rows(["XS", "M", "XL"]);
  await click("Density");
  assert.ok(await button("Include regular").isDisabled());
  await click("Preview compact");
  await pressed("compact");
  await click("spacious");
  await pressed("Preview spacious");
  await click("Include spacious");
  await pressed("regular");
  assert.equal(await button("spacious").count(), 0);
  await click("Published r1");
  await rows(["XS", "S", "M", "L", "XL"]);
  assert.ok(await button("Include compact").isDisabled());
  await click("Preview spacious");
  await pressed("spacious");
  await click("Draft");
  await pressed("Preview regular");
  await rows(["XS", "M", "XL"]);
  await click("Spacing");
  for (let i = -3; i <= 3; i++) {
    await click("Spacing " + (i > 0 ? "+" : "") + i);
    assert.equal((await cells("Button padding"))[1], String(20 + i));
    assert.equal(new Set(await cells("Cell padding")).size, 1);
  }
  await page.getByText("Spacing scale", { exact: true }).click();
  assert.ok(await page.locator(".distances").isVisible());
  await click("Corners");
  await click("Edit individually");
  const medium = page.getByLabel("M radius", { exact: true });
  await medium.fill("12");
  await medium.press("Tab");
  assert.equal(await medium.inputValue(), "6");
  await medium.fill("7");
  await medium.press("Tab");
  await click("Use automatic scale");
  await pressed("7 px");
  await click("Undo");
  assert.equal(await medium.inputValue(), "7");
  await toggle("Round by default").click();
  const action = '.row .stylos-button[data-size="medium"]';
  const field = '.row .stylos-select[data-size="medium"] .stylos-select-trigger';
  const radius = selector => css(selector, "borderTopLeftRadius");
  assert.equal(await radius(action), "20px");
  assert.equal(await radius(field), "20px");
  await click("Families");
  await click("Button");
  await toggle("Shadow").click();
  assert.equal(await css(action, "boxShadow"), "none");
  await frame.locator(action).press("Tab");
  await page.keyboard.press("Shift+Tab");
  assert.equal(await css(action, "outlineStyle"), "solid");
  await click("Input");
  await toggle("Round").click();
  assert.equal(await radius(action), "20px");
  assert.equal(await radius(field), "7px");
  const clear = '.row .stylos-select[data-size="medium"] .stylos-button-inner';
  assert.equal(await radius(clear), "1000px");
  assert.equal(await css(clear, "height"), "18px");
  await toggle("Shadow").click();
  const inputShadow = () => frame.locator('.row .stylos-select[data-size="medium"] .stylos-select-field')
    .evaluate(el => getComputedStyle(el, "::before").boxShadow);
  assert.equal(await inputShadow(), "none");
  await click("Foundations");
  await toggle("Round by default").click();
  await toggle("Round by default").click();
  assert.equal(await radius(field), "7px");
  await click("Families");
  await click("Reset to project");
  assert.equal(await radius(field), "20px");
  assert.equal(await toggle("Shadow").isChecked(), false);
  await click("Tag");
  assert.equal(await toggle("Shadow").count(), 0);
  assert.equal(await radius('.stylos-tag[data-size="medium"]'), "1000px");
  await toggle("Round").click();
  assert.equal(await radius('.stylos-tag[data-size="medium"]'), "4px");
  await click("Published r1");
  assert.ok(await toggle("Round").isDisabled());
  assert.notEqual(await inputShadow(), "none");
  await click("Draft");
  await click("Foundations");
  await click("Density");
  await click("Include spacious");
  await click("Scale");
  for (const [base, icons, shift] of [["32 px", "110%", "+3"], ["48 px", "90%", "-3"]]) {
    await click(base);
    await click(base === "32 px" ? "compact" : "spacious");
    await click(icons);
    await click("Spacing");
    await click("Spacing " + shift);
    for (const width of [1360, 1024]) {
      await page.setViewportSize({ width, height: 900 });
      await fits();
      const trigger = frame.locator(field);
      await trigger.click();
      await frame.getByRole("listbox").waitFor();
      await page.waitForFunction(() => {
        const doc = document.querySelector("iframe").contentDocument;
        const field = doc.querySelector('.row .stylos-select[data-size="medium"] .stylos-select-field').getBoundingClientRect();
        const panel = doc.querySelector(".stylos-dropdown").getBoundingClientRect();
        return Math.abs(field.left - panel.left) < 2 && Math.abs(field.width - panel.width) < 2;
      });
      await frame.getByRole("listbox").press("Escape");
      await frame.getByRole("listbox").waitFor({ state: "hidden" });
    }
    await click("Scale");
  }
  await page.locator(".status").filter({ hasText: /Saved/ }).waitFor();
  await page.reload();
  await pressed("48 px");
  await pressed("90%");
  await click("Components");
  await rows(["XS", "M", "XL"]);
  await click("Corners");
  assert.equal(await medium.inputValue(), "7");
  await click("Families");
  await click("Input");
  assert.equal(await toggle("Shadow").isChecked(), false);
}
