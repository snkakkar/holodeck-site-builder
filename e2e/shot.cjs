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
const panelIdx = flags.findIndex(f => f === "--panel");
const panel = panelIdx >= 0 ? flags[panelIdx + 1] : null;
const jwt = "e30." + Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600, sub: "u1" })).toString("base64url") + ".x";

const projects = empty ? [] : [
  { id: "p1", name: "Cavender's Storefront", owner_id: "u1", updated_at: new Date().toISOString(), created_at: new Date().toISOString(),
    state: { id: "p1", name: "Cavender's Storefront", mode: "simple", project: { customerName: "Cavender's", industry: "Retail" }, simple: { panel: "done", selected: ["retailCab"] } } },
  { id: "p2", name: "Kendra Scott demo", owner_id: "u1", updated_at: new Date(Date.now() - 86400000 * 2).toISOString(), created_at: new Date().toISOString(),
    state: { id: "p2", name: "Kendra Scott demo", mode: "simple", project: { customerName: "Kendra Scott", industry: "Retail" }, simple: { panel: "basics", selected: ["retailCab"] } } },
  { id: "p3", name: "Nine Step Demo", owner_id: "u1", updated_at: new Date().toISOString(), created_at: new Date().toISOString(),
    state: { id: "p3", name: "Nine Step Demo", mode: "salesforce", project: { customerName: "Acme Corp", industry: "Retail" } } },
];

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: +process.env.W || 1440, height: 900 }, deviceScaleFactor: 2 });
  await ctx.addInitScript(t => { try { localStorage.setItem("bx-theme", t); localStorage.setItem("holo.onboarding.v1", JSON.stringify({ tourDone: true, neverShowAgain: true })); } catch (e) {} }, theme);
  const page = await ctx.newPage();
  page.on("pageerror", e => console.log("PAGEERROR", e.message));
  await page.route("**/auth/get-session*", r => r.fulfill({ json: login ? null : { user: { id: "u1", email: "me@salesforce.com", name: "Shachi K", emailVerified: true } } }));
  await page.route("**/auth/token*", r => r.fulfill({ json: { token: jwt } }));
  await page.route("**/rest/v1/**", r => {
    const u = r.request().url();
    const m = r.request().method();
    if (/\/projects/.test(u) && m === "GET") { const mm = /[?&]id=eq\.([^&]+)/.exec(u); return r.fulfill({ json: mm ? projects.filter(p => p.id === decodeURIComponent(mm[1])) : projects }); }
    if (/\/projects/.test(u) && (m === "POST" || m === "PATCH" || m === "PUT")) {
      let b = {}; try { b = JSON.parse(r.request().postData() || "{}"); } catch (e) {}
      if (Array.isArray(b)) b = b[0] || {};
      return r.fulfill({ status: 201, json: [Object.assign({ id: b.id || "new1", owner_id: "u1", created_at: new Date().toISOString(), updated_at: new Date().toISOString() }, b)] });
    }
    return r.fulfill({ json: [] });
  });
  await page.route("**/api/**", async r => { if (global.__hold) await new Promise(res => setTimeout(res, 60000)); r.fulfill({ json: {} }).catch(() => {}); });
  await page.goto(BASE + "/builder/", { waitUntil: "networkidle" });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: out + "-home.png", fullPage: true });
  console.log("saved", out + "-home.png");
  if (login) { await browser.close(); return; }
  if (panel) {
    const pid = "px";
    const st = { id: pid, name: "Acme Storefront", mode: "simple", project: { customerName: "Acme Outdoors", industry: "Outdoor Retail", website: "acme.com" },
      brand: { mode: "salesforce", logoPath: "", primaryColor: "#0f766e", secondaryColor: "#1e3a8a", accentColor: "#f59e0b" },
      simple: { panel, selected: ["retailCab"], entry: "storefront", _progress: 0.45, _status: "Generating product imagery…" },
      slides: (panel === "done" || panel === "generate") ? [{ id: "s1", sectionId: "demo", title: "Storefront" }] : [] };
    projects.push({ id: pid, name: "Acme Storefront", owner_id: "u1", updated_at: new Date().toISOString(), created_at: new Date().toISOString(), state: st });
    await page.reload({ waitUntil: "networkidle" });
    await page.waitForTimeout(1000);
    await page.locator(".bx-proj-card", { hasText: "Acme Storefront" }).getByText("Open", { exact: true }).click();
    await page.waitForTimeout(1800);
    if (panel === "generate") { // interrupted builds reset to basics on load; kick a real build via the Build chip
      global.__hold = true;
      await page.getByText("Rebuild demo").click();
      await page.waitForTimeout(+process.env.GEN_WAIT || 300);
    }
    await page.screenshot({ path: out + "-" + panel + ".png", fullPage: true });
    console.log("saved", out + "-" + panel + ".png");
    await browser.close(); return;
  }
  if (openName) {
    await page.locator(".bx-proj-card", { hasText: openName }).getByText("Open", { exact: true }).click();
    await page.waitForTimeout(1500);
    await page.screenshot({ path: out + "-proj.png", fullPage: true });
    console.log("saved", out + "-proj.png");
    if (flags.includes("--export")) { await page.getByText("Export", { exact: true }).first().click(); await page.waitForTimeout(800); await page.screenshot({ path: out + "-export.png" }); await page.keyboard.press("Escape"); await page.evaluate(() => { const m=document.getElementById("bxModal"); if(m) m.hidden=true; }); console.log("saved", out + "-export.png"); }
    if (flags.includes("--profile")) { await page.click(".bx-avatar"); await page.waitForTimeout(800); await page.screenshot({ path: out + "-profile.png", fullPage: true }); console.log("saved", out + "-profile.png"); }
    if (flags.includes("--feedback")) { await page.getByText("Feedback", { exact: true }).first().click(); await page.waitForTimeout(800); await page.screenshot({ path: out + "-feedback.png", fullPage: true }); console.log("saved", out + "-feedback.png"); }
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
  await page.screenshot({ path: out + "-open.png", clip: { x: 0, y: 0, width: +process.env.W || 1440, height: 1100 } });
  console.log("saved", out + "-open.png");
  await browser.close();
})();
