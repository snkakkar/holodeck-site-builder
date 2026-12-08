// Runs the standalone screen-capture check scripts under node:test so they
// gate `npm test` (they exit non-zero on failure).
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const dir = path.dirname(fileURLToPath(import.meta.url));
for (const f of ["capture-path-check.mjs", "manifest-screen-panels-check.mjs"]) {
  test(f + " exits 0", () => {
    const r = spawnSync(process.execPath, [path.join(dir, f)], { encoding: "utf8", timeout: 60000 });
    assert.equal(r.status, 0, (r.stdout || "") + (r.stderr || ""));
  });
}
