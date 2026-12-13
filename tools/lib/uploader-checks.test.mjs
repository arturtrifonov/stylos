import test from "node:test";
import assert from "node:assert/strict";
import { acceptsFile, checkFiles } from "../../packages/ui/src/behaviors/uploader.ts";

const file = (name, type, size = 10) => ({ name, type, size });

test("accept matches MIME types, type families and extensions, case-insensitively", () => {
  assert.equal(acceptsFile(file("a.png", "image/png"), "image/png,image/jpeg"), true);
  assert.equal(acceptsFile(file("a.gif", "image/gif"), "image/*"), true);
  assert.equal(acceptsFile(file("A.WEBP", ""), ".webp"), true);
  assert.equal(acceptsFile(file("a.pdf", "application/pdf"), "image/*, .webp"), false);
  assert.equal(acceptsFile(file("a.pdf", "application/pdf"), ""), true, "an empty accept takes any type");
});

test("files that pass keep their order; the first reason is type, then size, then count", () => {
  const files = [file("1.png", "image/png"), file("2.pdf", "application/pdf"), file("3.png", "image/png", 999), file("4.png", "image/png"), file("5.png", "image/png")];
  const result = checkFiles(files, { accept: "image/png", maxSize: 100, maxCount: 2 });
  assert.deepEqual(result.accepted.map(f => f.name), ["1.png", "4.png"]);
  assert.equal(result.rejection, "type");
  assert.equal(checkFiles(files.slice(2), { accept: "image/png", maxSize: 100, maxCount: 2 }).rejection, "size");
  assert.equal(checkFiles([files[0], files[3], files[4]], { accept: "image/png", maxCount: 2 }).rejection, "count");
});

test("no rules take everything; zero limits mean no limit", () => {
  const files = [file("a", "", 1e9), file("b", "x/y")];
  assert.deepEqual(checkFiles(files), { accepted: files, rejection: null });
  assert.deepEqual(checkFiles(files, { maxSize: 0, maxCount: 0 }).accepted, files);
});
