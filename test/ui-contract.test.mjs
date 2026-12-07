// Static guard for the DOM / script-order contracts the builder UI rebuild must
// preserve. builder.js, the progress painters, the tours and the exporters look
// these up by id/class, so a restyle that drops one fails silently at runtime.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "builder");
const html = readFileSync(path.join(dir, "index.html"), "utf8");
const js = readFileSync(path.join(dir, "builder.js"), "utf8");

// Ids that must exist either in the static shell or be created by builder.js.
const FIXED_IDS = [
  "bxTopbarLeft", "bxTopbarActions", "bxShell", "bxModal", "bxModalTitle", "bxModalBody", "bxToast",
  "bxPage", "bxStepList", "bxSaveIndicator", "bxMain", "bxSide", "bxSideTitle", "bxSideSub", "bxSideBody",
  "bxQualityFooter", "bxReadOnlyBanner", "bxZipProgress", "bxSimpleProgress", "bxSimpleStages",
];
// Id prefixes builder.js builds dynamically (per-app progress bars).
const ID_PREFIXES = ["bx-appgen-fill-", "bx-appgen-status-"];
// Classes the in-place progress painters / tours query.
const CLASSES = ["bx-progress-fill", "bx-progress-label", "bx-simple-stage", "bx-avatar"];

test("fixed DOM ids are still present", () => {
  for (const id of FIXED_IDS) {
    assert.ok(html.includes(id) || js.includes(id), `missing id ${id}`);
  }
});

test("static shell ids stay in index.html", () => {
  for (const id of ["bxTopbarLeft", "bxTopbarActions", "bxShell", "bxModal", "bxModalTitle", "bxModalBody", "bxToast"]) {
    assert.match(html, new RegExp(`id="${id}"`), `index.html lost #${id}`);
  }
});

test("dynamic id prefixes and painter classes remain in builder.js", () => {
  for (const p of [...ID_PREFIXES, ...CLASSES]) assert.ok(js.includes(p), `builder.js lost ${p}`);
});

test("script order: auth before project-store, builder.js last", () => {
  const srcs = [...html.matchAll(/<script[^>]*\ssrc="([^"]+)"/g)].map(m => m[1]);
  const idx = f => srcs.findIndex(s => s.endsWith(f));
  assert.ok(idx("auth.js") >= 0 && idx("project-store.js") >= 0, "auth.js / project-store.js not found");
  assert.ok(idx("auth.js") < idx("project-store.js"), "auth.js must load before project-store.js");
  assert.equal(srcs[srcs.length - 1], "builder.js", "builder.js must load last");
  assert.ok(idx("simple-experiences.js") < idx("builder.js"));
});

test("Playfair Display stays loaded (the .sf-* preview uses it)", () => {
  assert.match(html, /Playfair\+Display/);
});
