import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repo = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const norm = (s) => s.replace(/\s+/g, "");

function load(file) {
  const win = {};
  const ctx = vm.createContext({ window: win, console });
  ctx.self = win; ctx.globalThis = ctx;
  vm.runInContext(fs.readFileSync(path.join(repo, "builder", file), "utf8"), ctx, { filename: file });
  return win;
}

const GEN = load("retail-cab-config-generator.js").HOLO_RETAILCABGEN;
// Strip // comments (none of the compared code contains "//" inside strings).
const template = norm(fs.readFileSync(path.join(repo, "demo-apps/retail-cab/js/brand-config.js"), "utf8").replace(/\/\/.*$/gm, ""));

test("generated brand-config.js loader snippets match the template's brand-config.js", () => {
  for (const [name, code] of Object.entries(GEN.LOADER)) {
    // personaAlias is spelled against `_cfg`/`BrandConfig` in different spots of
    // the template; compare its shape with the variable name normalised.
    const want = name === "personaAlias" ? norm(code) : norm(code);
    const hay = name === "personaAlias" ? template.replace(/_cfg/g, "BrandConfig") : template;
    assert.ok(hay.includes(want.replace(/^iftypeof.*?return;/, "")), "drifted from template: " + name);
  }
});

test("emitted brand-config.js is valid JS and contains every loader snippet", () => {
  const out = GEN.toBrandConfigJs({ brand: { name: "X" }, trends: [{ filterSpec: { families: ["a"] } }] }, "X");
  new vm.Script(out);
  for (const code of Object.values(GEN.LOADER)) assert.ok(norm(out).includes(norm(code)));
});

test("every file in demo-apps/retail-cab is registered in the exporter template list", () => {
  const win = load("zip-exporter.js");
  const listed = new Set(win.HOLO_ZIP.retailCabTemplateFiles().map((f) => f.dest));
  const root = path.join(repo, "demo-apps/retail-cab");
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(path.join(d, e.name)) : [path.relative(root, path.join(d, e.name))]);
  for (const f of walk(root)) {
    if (f.endsWith(".DS_Store") || f === "images/birthdaypromo.png" || f === "CONFIG_CONTRACT.md") continue; // birthdaypromo.png: unreferenced stock asset, never shipped; CONFIG_CONTRACT.md: dev-only doc
    assert.ok(listed.has(f), "not in exporter list: " + f);
  }
  for (const d of listed) assert.ok(fs.existsSync(path.join(root, d)), "listed but missing: " + d);
});
