import assert from "node:assert/strict";

export async function checkHistory(page, url, store, id) {
  const button = name => page.getByRole("button", { name, exact: true });
  const click = name => button(name).click();
  const project = () => store.get(id);
  const draft = () => page.locator(".timeline .row").first().click();
  const choose = n => page.locator(".timeline .row").filter({ has: page.getByText("r" + n, { exact: true }) }).click();
  const saved = () => page.locator(".status").filter({ hasText: /Saved/ }).waitFor();
  const closed = () => page.locator("dialog[open]").waitFor({ state: "hidden" });
  const frame = page.frameLocator("iframe");
  const email = frame.locator("input[type=email]");
  const css = () => frame.locator("head style").last().textContent();
  const save = async (label, both) => {
    await click("Save revision");
    await page.locator('dialog[open] input[name="title"]').fill(label);
    await click(both ? "Save and publish" : "Save");
  };

  // The preceding Colors check configured AAA as blocking on Stylos.
  await save("Edited palette", true);
  await page.getByText("Resolve blocking checks before publishing.").waitFor();
  assert.ok(await button("Confirm publication").isDisabled());
  await click("Cancel");
  await closed();
  assert.equal(store.get("stylos").publishedRevision, 1);
  assert.deepEqual(store.history("stylos").revisions[0].configuration.colors, store.get("stylos").draft.configuration.colors);

  await page.goto(url + "/#/" + id);
  await page.reload();
  await email.fill("history@example.org");
  const initial = await css();
  await save("Original size", true);
  await button("Confirm publication").waitFor();
  await click("Cancel");
  await closed();
  assert.equal(project().latestRevision, 1);
  assert.equal(project().publishedRevision, null);
  await click("Publish");
  await click("Confirm publication");
  await closed();
  assert.equal(project().publishedRevision, 1);
  await page.getByText("Download files").click();
  for (const name of ["stylos.lock.json", "tokens.css", "figma-library.json", "manifest.json"]) {
    const link = page.getByRole("link", { name, exact: true });
    const response = await page.request.get(new URL(await link.getAttribute("href"), url).href);
    assert.ok(response.ok());
    assert.match(response.headers()["content-disposition"], /attachment/);
    assert.ok((await response.body()).equals(store.download(id, 1, name)));
  }
  await click("Foundations");
  await click("46 px");
  await saved();
  await click("History");
  await page.getByText("scale / anchor").waitFor();
  await click("Published r1");
  assert.ok(await css() === initial);
  await click("Draft");
  assert.ok(await css() !== initial);
  await click("Impact");
  await page.getByText(/Partial coverage/).waitFor();
  for (const width of [1360, 1024]) {
    await page.setViewportSize({ width, height: 900 });
    assert.ok(await page.locator("html").evaluate(el => el.scrollWidth <= el.clientWidth));
  }
  await save("Larger controls", true);
  await click("Confirm publication");
  await closed();
  assert.equal(project().publishedRevision, 2);
  assert.equal(await email.inputValue(), "history@example.org");
  await click("Foundations");
  await click("36 px");
  await saved();
  await click("History");
  await choose(1);
  await click("Republish");
  await page.getByText(/Draft changes are excluded/).waitFor();
  await click("Confirm republish");
  await closed();
  assert.equal(project().draft.configuration.scale.anchor, 36);
  assert.deepEqual(store.history(id).events.map(event => event.revision), [1, 2, 1]);
  await click("Restore to draft");
  await click("Restore");
  await closed();
  assert.equal(project().latestRevision, 3);
  assert.equal(project().draft.configuration.scale.anchor, 40);
  await save("Restored", false);
  await closed();
  assert.equal(project().latestRevision, 4);
  await page.getByLabel("Compare against").selectOption({ index: 0 });
  await click("r3");
  assert.ok(await css() !== initial);
  await draft();
  await click("Foundations");
  await click("Published r1");
  assert.ok(await css() === initial);
  assert.equal(await email.inputValue(), "history@example.org");

  // Simulate an earlier build of 0.4.0 with a different scale schema.
  function archiveFirst(history) {
    const original = history.revisions.find(row => row.revision === 1);
    original.system.build = "7d3343c".padEnd(64, "0");
    original.configuration.scale = { anchor: 40, difference: 0.2 };
  }
  await page.route("**/api/projects/" + id + "/history", async route => {
    const history = store.history(id);
    archiveFirst(history);
    await route.fulfill({ json: history });
  });
  await page.route("**/api/projects/" + id + "/restore", async route => {
    const response = await route.fetch();
    const result = await response.json();
    archiveFirst(result.history);
    await route.fulfill({ response, json: result });
  });
  // When the publication is archived, restoring a current revision must
  // fall back to the latest compatible comparison, even after the POST.
  await page.reload();
  await click("History");
  await page.getByText(/Archived · 7d3343c/).waitFor();
  await choose(4);
  await click("Restore to draft");
  await click("Restore");
  await closed();
  await page.getByText("r4 → Draft").waitFor();
  await page.getByLabel("Compare against").waitFor();

  // Like the hosted project, keep the current publication next to an
  // incompatible r1. Other current revisions should remain selectable.
  const snapshot = project();
  store.command(id, "publish", { projectId: id, build: snapshot.draft.system.build, version: snapshot.version,
    baseRevision: snapshot.latestRevision, publishedRevision: 1, revision: 2 });
  await page.reload();
  await click("History");
  await page.getByText(/Archived · 7d3343c/).waitFor();
  await click("Impact");
  await choose(2);
  await page.getByText("r4 → r2").waitFor();
  assert.equal(await page.getByRole("option", { name: /^r1 ·/ }).count(), 0);
  assert.ok(await css() !== initial);
  await choose(1);
  const archive = page.getByRole("dialog");
  await archive.getByText("Download original files").waitFor();
  assert.equal(await archive.getByRole("link").count(), 4);
  assert.match(await archive.getByRole("link", { name: "tokens.css" }).getAttribute("href"), /publications\/1\/tokens.css$/);
  await click("Close");
  await closed();
  await page.locator(".timeline .event").filter({ hasText: "r1" }).first().click();
  await archive.getByText("Download original files").waitFor();
  await click("Close");
  await closed();
  await draft();
  await page.getByLabel("Compare against").selectOption({ label: "r2 · Published · Larger controls" });
  await click("Published r2");
  assert.ok(await css() !== initial);
  await click("Draft");
  assert.ok(await css() === initial);
}
