import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "builder");
function load(file) {
  const win = {};
  const ctx = vm.createContext({ window: win, console });
  ctx.self = win; ctx.globalThis = ctx;
  vm.runInContext(fs.readFileSync(path.join(root, file), "utf8"), ctx, { filename: file });
  return { win, ctx };
}

const paths = load("paths.js").win.HOLO_PATHS.all();
const sim = load("simple-experiences.js");
const exps = (sim.win.HOLO_SIMPLE_EXP || sim.ctx.HOLO_SIMPLE_EXP || {}).experiences || [];
const builderSrc = fs.readFileSync(path.join(root, "builder.js"), "utf8");
const m = builderSrc.match(/const PATH_ACTIONS = \{([\s\S]*?)\n  \};/);

test("PATH_ACTIONS is parseable", () => { assert.ok(m); });
const actionKeys = m ? [...m[1].matchAll(/^\s*(\w+)\s*:/gm)].map((x) => x[1]) : [];

test("path ids are unique", () => {
  const ids = paths.map((p) => p.id);
  assert.equal(new Set(ids).size, ids.length);
});
test("exactly one hero, wired to storefront", () => {
  const heroes = paths.filter((p) => p.tier === "hero");
  assert.equal(heroes.length, 1);
  assert.equal(heroes[0].action, "storefront");
});
test("comingSoon entries have null action", () => {
  for (const p of paths.filter((p) => p.status === "comingSoon")) assert.equal(p.action, null, p.id);
});
test("live entries have an action present in PATH_ACTIONS", () => {
  for (const p of paths.filter((p) => p.status === "live")) {
    assert.ok(p.action, p.id);
    assert.ok(actionKeys.includes(p.action), p.id + " -> " + p.action);
  }
});
test("path ids do not collide with live experience ids (except storefront mapping)", () => {
  const expIds = new Set((Array.isArray(exps) ? exps : Object.values(exps)).map((e) => e.id));
  for (const p of paths) {
    if (p.id === "connectedStorefront") continue;
    assert.ok(!expIds.has(p.id), p.id + " collides with an experience id");
  }
});

// ── Home = 3 build boxes + gallery link; legacy paths hidden but resolvable ──
const HP = load("paths.js").win.HOLO_PATHS;
test("home shows exactly 3 build boxes and a gallery entry", () => {
  const boxes = HP.home().filter((p) => p.tier === "hero" || p.tier === "alt").map((p) => p.id);
  assert.deepEqual([...boxes], ["connectedStorefront", "holistic", "clientelingApp"]);
  assert.deepEqual([...HP.links().map((p) => p.id)], ["gallery"]);
});
test("hidden paths still resolve", () => {
  for (const id of ["guided", "script", "aubrey", "contentful", "palmata"]) {
    assert.ok(HP.byId(id), id);
    assert.ok(HP.hidden().some((p) => p.id === id), id);
    assert.ok(!HP.home().some((p) => p.id === id), id);
  }
});
test("Step 1 lists Contentful and Palmata layers wired to cxContent/cxAeo", () => {
  const layers = (sim.win.HOLO_SIMPLE_EXP || sim.ctx.HOLO_SIMPLE_EXP).layers;
  const byId = Object.fromEntries(layers.map((l) => [l.id, l]));
  assert.equal(byId.contentful.answerKey, "cxContent");
  assert.equal(byId.palmata.answerKey, "cxAeo");
  assert.match(byId.contentful.blurb, /mock Slack org/i);
  assert.ok(layers.every((l) => l.requires === "retailCab"));
  assert.ok(!exps.some((e) => e.id === "contentful" || e.id === "palmata"));
});
test("menu renderer auto-selects the storefront for a layer", () => {
  assert.match(builderSrc, /sim\.answers\.general\[l\.answerKey\] = "yes";\s*if \(sim\.selected\.indexOf\("retailCab"\) === -1\) sim\.selected\.push\("retailCab"\)/);
});
