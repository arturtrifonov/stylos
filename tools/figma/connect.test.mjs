import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { publishedLibrary } from "../../apps/figma-plugin/connect.mjs";

test("the Figma panel verifies a numbered publication and sends its token only to Studio", async () => {
  const base = "https://stylos.arturtrifonov.com/app/api/connect/brand/";
  const token = "stylos_" + "x".repeat(43);
  const build = "a".repeat(64), release = "0.4.0";
  const project = { projectId: "brand", revision: 3, build };
  const file = JSON.stringify({ project, version: 2, release });
  const sha256 = { "figma-library.json": createHash("sha256").update(file).digest("hex") };
  const manifest = { ...project, version: 3, libraryVersion: 2, system: { build, version: release }, sha256 };
  const calls = [];
  function read({ address = base, number = "", record = manifest, bytes = file, status = 200 } = {}) {
    return publishedLibrary(address, token, number, build, release, async (url, options) => {
      calls.push(url);
      assert.equal(options.credentials, "omit");
      assert.equal(options.redirect, "error");
      assert.equal(options.headers.authorization, "Bearer " + token);
      return new Response(url.endsWith("manifest.json") ? JSON.stringify(record) : bytes, { status });
    });
  }
  for (const address of ["http://studio.io/", base + "?token=bad", base + "../", base.replace(".com", ".com.example.org")]) {
    await assert.rejects(read({ address }), /hosted project URL/);
  }
  assert.deepEqual(calls, []);
  assert.equal(await read(), file);
  assert.deepEqual(calls.splice(0), [base + "manifest.json", base + "3/figma-library.json"]);
  assert.equal(await read({ number: "3" }), file);
  assert.equal(calls[0], base + "3/manifest.json");
  await assert.rejects(read({ number: "4" }), /Unexpected/);
  await assert.rejects(read({ status: 401 }), /token/);
  await assert.rejects(read({ bytes: file + " " }), /checksum/);
  await assert.rejects(read({ record: { ...manifest, revision: 5 } }), /differs/);
  await assert.rejects(read({ record: { ...manifest, system: { build: "bad" } } }), /Unexpected/);
});
