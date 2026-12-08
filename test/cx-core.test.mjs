import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "demo-apps", "cx-layers-preview");
const read = (f) => fs.readFileSync(path.join(dir, f), "utf8");

test("cx-core, bridge and index parse", () => {
  for (const f of ["cx-core.js", "palmata-bridge.js", "contentful-ui.js", "slack-ui.js", "palmata-ui.js"]) new Function(read(f));
});
test("legacy shell files are gone", () => {
  assert.ok(!fs.existsSync(path.join(dir, "app.js")));
  assert.ok(!fs.existsSync(path.join(dir, "aeo-fixture.js")));
});
test("index loads layers conditionally and is file:// safe (no modules)", () => {
  const h = read("index.html");
  assert.ok(/layers/.test(h) && !/type="module"/.test(h));
});
test("core and layer UIs carry no customer strings", () => {
  for (const f of ["cx-core.js", "palmata-bridge.js", "contentful-ui.js", "palmata-ui.js"]) assert.ok(!/cavender|rodeo|\broper\b/i.test(read(f)), f);
});
