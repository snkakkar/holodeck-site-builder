// builder/holodeck-shared.js is canonical; demo/js/holodeck-shared.js is a
// served copy refreshed by `npm run sync:shared`. They must stay identical.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
test("holodeck-shared.js copies are identical", () => {
  const a = readFileSync(path.join(root, "builder/holodeck-shared.js"));
  const b = readFileSync(path.join(root, "demo/js/holodeck-shared.js"));
  assert.ok(a.equals(b), "copies differ - run `npm run sync:shared`");
});

test("HOLO_SHARED.escapeHtml is quote-safe and null-tolerant", async () => {
  const { loadIife } = await import("./helpers/load-iife.mjs");
  const S = loadIife("builder/holodeck-shared.js").win.HOLO_SHARED;
  const assert = (await import("node:assert/strict")).default;
  assert.equal(S.escapeHtml(`<a href="x" t='y'>&</a>`), "&lt;a href=&quot;x&quot; t=&#39;y&#39;&gt;&amp;&lt;/a&gt;");
  assert.equal(S.escapeHtml(null), "");
  assert.equal(S.escapeHtml(undefined), "");
  assert.equal(S.escapeHtml(42), "42");
  assert.equal(S.normHex6("#abc123", "X"), "ABC123");
  assert.equal(S.normHex6("nope", "X"), "X");
  assert.equal(S.normHex6(undefined, "X"), "X");
  assert.equal(JSON.stringify(S.parsePath("a[0].b")), JSON.stringify(["a", 0, "b"]));
  assert.equal(S.getAtPath({ a: [{ b: 5 }] }, "a[0].b"), 5);
  assert.equal(S.safeSlug({ name: "Acme Co!" }), "acme-co");
});
