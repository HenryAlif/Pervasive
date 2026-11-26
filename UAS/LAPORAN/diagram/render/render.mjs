// Renders every diagram/*.mmd to diagram/*.png using Mermaid inside headless Chrome.
// Usage (from this folder):  node render.mjs
// Mermaid is pinned in package.json; the bundle is loaded from node_modules.
import { spawn } from "node:child_process";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DIAG = path.resolve(HERE, "..");
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const PORT = 9400;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const getJSON = (u) => new Promise((res, rej) => http.get(u, (r) => { let s = ""; r.on("data", (c) => (s += c)); r.on("end", () => res(JSON.parse(s))); }).on("error", rej));

const files = fs.readdirSync(DIAG).filter((f) => f.endsWith(".mmd"));
if (files.length === 0) throw new Error("no .mmd files in " + DIAG);

const profile = path.join(process.env.CLAUDE_JOB_DIR || HERE, "tmp", "render-profile");
const chrome = spawn(CHROME, ["--headless=new", "--disable-gpu", "--no-sandbox", `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, "about:blank"], { stdio: "ignore" });

let target;
for (let i = 0; i < 60 && !target; i++) {
  await sleep(250);
  try { target = (await getJSON(`http://127.0.0.1:${PORT}/json/list`)).find((t) => t.type === "page"); } catch {}
}
if (!target) throw new Error("chrome did not start");

const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0;
const pending = new Map();
ws.onmessage = (m) => { const msg = JSON.parse(m.data); if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); } };
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const evalJS = async (expression) => {
  const res = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (res.result.exceptionDetails) throw new Error(JSON.stringify(res.result.exceptionDetails).slice(0, 300));
  return res.result.result.value;
};

// A page that loads the local Mermaid bundle as a file:// script.
const bundle = "file:///" + path.join(HERE, "node_modules/mermaid/dist/mermaid.min.js").replace(/\\/g, "/");
await send("Page.enable");
fs.writeFileSync(path.join(HERE, "host.html"), "<!doctype html><meta charset=utf-8><body></body>");
await send("Page.navigate", { url: "file:///" + path.join(HERE, "host.html").replace(/\\/g, "/") });
await sleep(300);
await evalJS(`new Promise((ok, bad) => { const s = document.createElement('script'); s.src = ${JSON.stringify(bundle)}; s.onload = ok; s.onerror = () => bad(new Error('mermaid load failed')); document.head.appendChild(s); })`);

const report = [];
for (const file of files) {
  const src = fs.readFileSync(path.join(DIAG, file), "utf8");
  const dataUrl = await evalJS(`(async () => {
    mermaid.initialize({ startOnLoad: false, theme: 'default', securityLevel: 'strict', flowchart: { htmlLabels: true, curve: 'basis' } });
    const src = ${JSON.stringify(src)};
    const { svg } = await mermaid.render('d' + Math.random().toString(36).slice(2), src);
    const box = document.createElement('div'); box.style.cssText = 'position:absolute;left:0;top:0;background:#fff;padding:24px;font-family:Segoe UI,Arial,sans-serif;';
    box.innerHTML = svg; document.body.innerHTML = ''; document.body.appendChild(box);
    const svgEl = box.querySelector('svg');
    // Mermaid scales the SVG to its container through max-width; give it its natural size instead.
    svgEl.removeAttribute('width'); svgEl.style.maxWidth = 'none'; svgEl.style.width = 'auto';
    const vb = svgEl.viewBox.baseVal; const w0 = vb.width, h0 = vb.height;
    svgEl.setAttribute('width', w0); svgEl.setAttribute('height', h0);
    return JSON.stringify({ w: Math.ceil(w0) + 48, h: Math.ceil(h0) + 48 });
  })()`);
  const { w, h } = JSON.parse(dataUrl);
  await send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 2, mobile: false });
  await sleep(150);
  const shot = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true, clip: { x: 0, y: 0, width: w, height: h, scale: 1 } });
  const out = path.join(DIAG, file.replace(/\.mmd$/, ".png"));
  fs.writeFileSync(out, Buffer.from(shot.result.data, "base64"));
  report.push(`${file} -> ${path.basename(out)} (${w}x${h} css, 2x)`);
}

console.log(report.join("\n"));
ws.close();
chrome.kill();
process.exit(0);
