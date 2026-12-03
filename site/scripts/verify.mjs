// Loads every page (desktop + phone), exercises the year switch, the talk filter and the globe,
// saves screenshots to ../screenshots/<label>/ and fails on console errors.
// Usage: node scripts/verify.mjs [baseUrl] [label]
import { chromium } from "playwright";
import fs from "node:fs";

const base = process.argv[2] || "http://localhost:5173/";
const label = process.argv[3] || "private";
const out = `../screenshots/${label}`;
fs.mkdirSync(out, { recursive: true });
const pages = ["", "overview", "geography", "ai", "fields", "findings", "cross", "compare", "papers", "data", "methodology"];
const errors = [];
const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });

async function run(name, viewport, full) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on("console", (m) => { if (m.type() === "error") errors.push(`[${name}] ${m.text()}`); });
  page.on("pageerror", (e) => errors.push(`[${name}] pageerror ${e.message}`));
  for (const p of pages) {
    await page.goto(`${base}#/${p}`);
    await page.waitForSelector("main h1", { timeout: 15000 });
    await page.waitForTimeout(p === "geography" ? 4500 : 700);
    await page.screenshot({ path: `${out}/${name}-${p || "welcome"}.png`, fullPage: full });
    const text = await page.locator("main").innerText();
    const bad = text.match(/.{0,40}(\bundefined\b|\bNaN\b|\[object Object\]|lorem ipsum|\bnull\b).{0,40}/);
    if (bad) errors.push(`[${name}] suspicious text on ${p || "welcome"}: ${bad[0]}`);
    const sw = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (sw > 4) errors.push(`[${name}] horizontal overflow of ${sw}px on ${p || "welcome"}`);
  }
  if (name === "desktop") {
    // year switch + talk filter on each analysis page
    for (const y of ["QIP 2025", "QIP 2026", "QIP 2027"]) {
      for (const p of ["overview", "geography", "ai", "fields", "findings", "papers"]) {
        await page.goto(`${base}#/${p}`); await page.waitForSelector("main h1");
        await page.getByRole("button", { name: y, exact: true }).click();
        await page.waitForTimeout(p === "geography" ? 2500 : 300);
        if (p === "overview" || p === "geography") await page.screenshot({ path: `${out}/year-${y.slice(4)}-${p}.png` });
      }
    }
    await page.goto(`${base}#/ai`); await page.getByRole("button", { name: "QIP 2027", exact: true }).click();
    await page.getByRole("button", { name: "Plenary", exact: true }).click(); await page.waitForTimeout(300);
    await page.screenshot({ path: `${out}/filter-plenary-ai.png` });
    const stat = await page.locator(".stat .d").first().innerText();
    console.log("plenary filter, AI stat:", stat);
    await page.getByRole("button", { name: "All talks", exact: true }).click();
    // globe: toggle counting mode, zoom, click a leaderboard row, read the side panel
    await page.goto(`${base}#/geography`); await page.waitForSelector(".citymark", { state: "attached", timeout: 20000 }).catch(() => {}); await page.waitForTimeout(1500);
    const marks = await page.locator(".citymark").count();
    console.log("globe city markers:", marks);
    if (!marks) errors.push("globe has no city markers");
    await page.getByRole("button", { name: "Papers with ≥ 1 author" }).click(); await page.waitForTimeout(1200);
    await page.screenshot({ path: `${out}/globe-presence.png` });
    await page.getByRole("button", { name: "Fractional points" }).click();
    await page.evaluate(() => window.__globe.pointOfView({ lat: 42, lng: -74, altitude: 0.35 }, 0)); await page.waitForTimeout(2500);
    await page.screenshot({ path: `${out}/globe-zoom-us-east.png` });
    await page.evaluate(() => window.__globe.pointOfView({ lat: 49, lng: 8, altitude: 0.5 }, 0)); await page.waitForTimeout(2500);
    await page.screenshot({ path: `${out}/globe-zoom-europe.png` });
    await page.evaluate(() => window.__globe.pointOfView({ lat: 20, lng: 110, altitude: 1.4 }, 0)); await page.waitForTimeout(2500);
    await page.screenshot({ path: `${out}/globe-asia.png` });
    await page.locator(".citymark circle.inst").first().click({ force: true }).catch(() => {});
    await page.locator("table.tbl tr.rowlink").first().click(); await page.waitForTimeout(1200);
    const panel = await page.locator(".g-side > .card h3").first().innerText();
    console.log("selected from leaderboard:", panel);
    await page.screenshot({ path: `${out}/globe-selected.png` });
    // papers search
    await page.goto(`${base}#/papers`); await page.fill('input[type="search"]', "singapore"); await page.waitForTimeout(300);
    console.log("search 'singapore':", await page.locator(".card .small.muted").first().innerText());
  }
  await ctx.close();
}
await run("desktop", { width: 1440, height: 900 }, true);
await run("phone", { width: 390, height: 844 }, true);
await browser.close();
if (errors.length) { console.log("ERRORS:\n" + errors.join("\n")); process.exit(1); }
console.log("OK: all pages loaded without console errors. Screenshots in", out);
