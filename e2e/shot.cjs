// Dev-only screenshot harness: mocks auth + data API so the builder renders
// past login. Usage: node e2e/shot.cjs <outPrefix> [theme] [--empty]
// Playwright is resolved from the npx cache; it is NOT a repo dependency.
const path = require("path");
const PW = process.env.PW_PATH || path.join(process.env.HOME, ".npm/_npx/e41f203b7505f1fb/node_modules/playwright");
const { chromium } = require(PW);

const BASE = process.env.BASE || "http://localhost:3100";
const [,, out = "/tmp/shot", theme = "dark", ...flags] = process.argv;
const empty = flags.includes("--empty");
const login = flags.includes("--login");
const openIdx = flags.findIndex(f => f === "--open");
const openName = openIdx >= 0 ? flags[openIdx + 1] : null;
const jwt = "e30." + Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600, sub: "u1" })).toString("base64url") + ".x";

const projects = empty ? [] : [
  { id: "p1", name: "Cavender's Storefront", owner_id: "u1", updated_at: new Date().toISOString(), created_at: new Date().toISOString(),
    state: { id: "p1", name: "Cavender's Storefront", mode: "simple", project: { customerName: "Cavender's", industry: "Retail" }, simple: { panel: "done", selected: ["retailCab"] } } },
  { id: "p2", name: "Kendra Scott demo", owner_id: "u1", updated_at: new Date(Date.now() - 86400000 * 2).toISOString(), created_at: new Date().toISOString(),
    state: { id: "p2", name: "Kendra Scott demo", mode: "simple", project: { customerName: "Kendra Scott", industry: "Retail" }, simple: { panel: "basics", selected: ["retailCab"] } } },
];

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  await ctx.addInitScript(t => { try { localStorage.setItem("bx-theme", t); localStorage.setItem("holo.onboarding.v1", JSON.stringify({ tourDone: true, neverShowAgain: true })); } catch (e) {} }, theme);
  const page = await ctx.newPage();
  page.on("pageerror", e => console.log("PAGEERROR", e.message));
  await page.route("**/auth/get-session*", r => r.fulfill({ json: login ? null : { user: { id: "u1", email: "me@salesforce.com", name: "Shachi K", emailVerified: true } } }));
  await page.route("**/auth/token*", r => r.fulfill({ json: { token: jwt } }));
  await page.route("**/rest/v1/**", r => {
    const u = r.request().url();
    const m = r.request().method();
    if (/\/projects/.test(u) && m === "GET") return r.fulfill({ json: projects });
    if (/\/projects/.test(u) && (m === "POST" || m === "PATCH" || m === "PUT")) {
      let b = {}; try { b = JSON.parse(r.request().postData() || "{}"); } catch (e) {}
      if (Array.isArray(b)) b = b[0] || {};
      return r.fulfill({ status: 201, json: [Object.assign({ id: b.id || "new1", owner_id: "u1", created_at: new Date().toISOString(), updated_at: new Date().toISOString() }, b)] });
    }
    return r.fulfill({ json: [] });
  });
  await page.route("**/api/**", r => r.fulfill({ json: {} }));
  await page.goto(BASE + "/builder/", { waitUntil: "networkidle" });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: out + "-home.png", fullPage: true });
  console.log("saved", out + "-home.png");
  if (login) { await browser.close(); return; }
  if (openName) {
    await page.locator(".bx-proj-card", { hasText: openName }).getByText("Open", { exact: true }).click();
    await page.waitForTimeout(1500);
    await page.screenshot({ path: out + "-proj.png", fullPage: true });
    console.log("saved", out + "-proj.png");
    await browser.close(); return;
  }
  if (flags.includes("--start")) {
    await page.click(".hx-hero-main");
    await page.waitForTimeout(900);
    await page.click(".hx-btn-primary.hx-btn-lg");
    await page.waitForTimeout(1800);
    await page.screenshot({ path: out + "-basics.png", fullPage: true });
    console.log("saved", out + "-basics.png");
    await browser.close(); return;
  }
  await page.click(".hx-hero-main");
  await page.waitForTimeout(1400);
  await page.screenshot({ path: out + "-open.png", clip: { x: 0, y: 0, width: 1440, height: 1100 } });
  console.log("saved", out + "-open.png");
  await browser.close();
})();
