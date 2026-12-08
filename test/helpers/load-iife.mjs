// Shared test helper: run browser IIFE script(s) inside a vm context with a fake `window`.
// Not matched by the `npm test` glob (test/*.test.mjs).
import fs from "node:fs";
import vm from "node:vm";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const repo = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

// loadIife(files, { dir, win, globals }) -> { win, ctx }
//   files: path(s) relative to `dir` (default: repo root)
//   win: initial window object; globals: extra context globals (e.g. setTimeout, URL)
export function loadIife(files, opts = {}) {
  const dir = opts.dir || repo;
  const win = opts.win || {};
  const ctx = vm.createContext(Object.assign({ window: win, console }, opts.globals || {}));
  ctx.self = win; ctx.globalThis = ctx;
  for (const f of [].concat(files)) vm.runInContext(fs.readFileSync(path.join(dir, f), "utf8"), ctx, { filename: path.basename(f) });
  return { win, ctx };
}
