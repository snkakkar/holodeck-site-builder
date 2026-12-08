// signInChunks: chunk by size, bounded parallelism, merge, failed chunks skipped.
import { test } from "node:test";
import assert from "node:assert/strict";
import { loadIife } from "./helpers/load-iife.mjs";

function store() {
  const win = { HOLO_AUTH: null };
  return loadIife("builder/project-store.js", { win, globals: { localStorage: { getItem() { return null; }, setItem() {}, removeItem() {} }, fetch: () => Promise.reject(new Error("no")) } }).win.HOLO_STORE;
}
test("signInChunks splits at 100, caps concurrency at 3, merges", async () => {
  const S = store()._signInChunks;
  const paths = Array.from({ length: 250 }, (_, i) => "ai/" + i + ".png");
  let inflight = 0, peak = 0; const sizes = [];
  const out = await S(paths, 100, 3, async (chunk) => {
    sizes.push(chunk.length); inflight++; peak = Math.max(peak, inflight);
    await new Promise((r) => setTimeout(r, 5)); inflight--;
    const m = {}; chunk.forEach((p) => { m[p] = "https://x/" + p; }); return m;
  });
  assert.deepEqual(sizes.sort((a, b) => b - a), [100, 100, 50]);
  assert.ok(peak <= 3);
  assert.equal(Object.keys(out).length, 250);
});
test("signInChunks skips a failing chunk and ignores junk", async () => {
  const S = store()._signInChunks;
  const paths = ["a", "b", "c"];
  const out = await S(paths, 1, 2, async (c) => { if (c[0] === "b") throw new Error("x"); return c[0] === "c" ? { c: 5 } : { a: "u" }; });
  assert.equal(JSON.stringify(out), JSON.stringify({ a: "u" }));
  assert.equal(Object.keys(await S([], 100, 3, async () => ({}))).length, 0);
});
