import assert from "node:assert/strict";

export async function checkConnect(page, url, store) {
  const button = name => page.getByRole("button", { name, exact: true });
  const click = name => button(name).click();
  const dialog = page.getByRole("dialog", { name: "Connect" });
  const before = store.get("stylos");
  await click("Connect");
  await dialog.getByText("Published r1").waitFor();
  assert.equal(await dialog.locator("code").textContent(), url + "/api/connect/stylos/");
  await dialog.locator("input").fill("Website");
  await click("Create token");
  await button("Copy Token").waitFor();
  const token = await dialog.locator("code").last().textContent();
  const fetchLock = () => fetch(url + "/api/connect/stylos/1/stylos.lock.json", { headers: { authorization: "Bearer " + token } });
  assert.equal((await (await fetchLock()).json()).revision, 1);
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  await click("Connect");
  await dialog.getByText("Website").waitFor();
  assert.ok(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth));
  assert.ok(!(await dialog.textContent()).includes(token));
  await click("Revoke");
  await click("Cancel");
  assert.equal((await fetchLock()).status, 200);
  await click("Revoke");
  await click("Revoke access");
  await dialog.getByText("Website").waitFor({ state: "hidden" });
  assert.equal((await fetchLock()).status, 401);
  await dialog.getByRole("button", { name: "Close", exact: true }).click();
  assert.deepEqual(store.get("stylos"), before);
}
