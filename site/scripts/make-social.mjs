// Renders the share banner (og-2.png, 1200x630) and the PNG icons into site/public/.
// Run after changing the wording or colours:  node scripts/make-social.mjs
import { chromium } from "playwright";
const FONTS = `<link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600;9..144,700&family=Roboto:wght@400;500&display=swap" rel="stylesheet">`;
const tile = (s) => `<!doctype html><html><head>${FONTS}<style>html,body{margin:0}body{width:${s}px;height:${s}px;display:grid;place-items:center;background:linear-gradient(135deg,#12b5e5,#10c4a8);font:700 ${s * 0.66}px/1 Fraunces,Georgia,serif;color:#fff}span{transform:translateY(-4%)}</style></head><body><span>Q</span></body></html>`;
const banner = `<!doctype html><html><head>${FONTS}<style>
html,body{margin:0}
body{width:1200px;height:630px;box-sizing:border-box;padding:64px 72px;background:linear-gradient(135deg,#0a4a66 0%,#0b6f86 45%,#0fa89a 100%);color:#fff;font-family:Roboto,system-ui,sans-serif;display:flex;flex-direction:column;justify-content:space-between;position:relative;overflow:hidden}
.grid{position:absolute;right:-60px;top:-60px;display:grid;grid-template-columns:repeat(5,92px);gap:14px;transform:rotate(8deg);opacity:.16}
.grid i{width:92px;height:92px;border-radius:18px;background:#fff}
.top{display:flex;align-items:center;gap:18px;font-size:27px;font-weight:500;letter-spacing:.01em;position:relative}
.q{width:64px;height:64px;border-radius:16px;background:linear-gradient(135deg,#12b5e5,#10c4a8);display:grid;place-items:center;font:700 42px/1 Fraunces,serif;box-shadow:0 6px 20px rgba(0,0,0,.2)}
h1{font:600 70px/1.08 Fraunces,Georgia,serif;margin:0;max-width:980px;letter-spacing:-.012em;position:relative}
.bot{font-size:27px;color:#d6f3f4;position:relative;line-height:1.4}
.bot b{color:#fff;font-weight:500}
</style></head><body>
<div class="grid">${"<i></i>".repeat(20)}</div>
<div class="top"><div class="q">Q</div>QIP accepted papers · 2025 – 2027</div>
<h1>Quantum information research in the age of AI</h1>
<div class="bot"><b>What 546 accepted QIP papers say</b> about AI usage, results, fields and geography.<br>An independent, automated analysis with open data.</div>
</body></html>`;
const b = await chromium.launch();
const shot = async (html, w, h, path) => { const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 }); await p.setContent(html, { waitUntil: "networkidle" }); await p.evaluate(() => document.fonts.ready); await p.screenshot({ path }); await p.close(); console.log("wrote", path); };
await shot(banner, 1200, 630, "public/og-2.png");
await shot(tile(180), 180, 180, "public/apple-touch-icon.png");
await shot(tile(64), 64, 64, "public/favicon.png");
await b.close();
