import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "builder");
const read = (f) => readFileSync(path.join(dir, f), "utf8");

test("PPTX/PDF vendor bundles are lazy, not static script tags", () => {
  const html = read("index.html");
  assert.ok(!/<script[^>]+src="vendor\/(pptxgen|jspdf)/.test(html), "vendor tags must not be static");
  assert.match(html, /window\.HOLO_LAZY/);
  assert.match(read("pptx-exporter.js"), /HOLO_LAZY\.load\("vendor\/pptxgen\.bundle\.js"\)/);
  assert.match(read("pdf-exporter.js"), /HOLO_LAZY\.load\("vendor\/jspdf\.umd\.min\.js"\)/);
});
