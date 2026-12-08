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
