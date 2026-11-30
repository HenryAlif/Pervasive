// Renders laporan.html to laporan.pdf with Chrome headless (no LaTeX needed).
// Usage: node render-pdf.mjs   (run from the LAPORAN folder, after build.sh)
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PORT = 9421;
const profile = path.join(process.env.TEMP || HERE, "laporan-pdf-profile");
fs.rmSync(profile, { recursive: true, force: true });

const proc = spawn(CHROME, ["--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
  "--no-first-run", "--disable-gpu", "about:blank"], { stdio: "ignore" });
try {
  for (let i = 0; i < 60; i++) { try { if ((await fetch(`http://127.0.0.1:${PORT}/json/version`)).ok) break; } catch {} await sleep(200); }
  const page = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).find((t) => t.type === "page");
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener("open", r));
  let id = 0; const pend = new Map();
  ws.addEventListener("message", (e) => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } });
  const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  await send("Page.enable");
  await send("Page.navigate", { url: pathToFileURL(path.join(HERE, "laporan.html")).href });
  await sleep(2500);
  // A4, Times-like body, print margins. Page numbers in the footer.
  const pdf = await send("Page.printToPDF", {
    paperWidth: 8.27, paperHeight: 11.69,
    marginTop: 0.79, marginBottom: 0.79, marginLeft: 1.18, marginRight: 0.79,
    printBackground: true, preferCSSPageSize: false,
    displayHeaderFooter: true, headerTemplate: "<span></span>",
    footerTemplate: `<div style="font-size:9px;width:100%;text-align:center;color:#555;font-family:Times New Roman"><span class="pageNumber"></span></div>`,
  });
  if (pdf.error) throw new Error(JSON.stringify(pdf.error));
  fs.writeFileSync(path.join(HERE, "laporan.pdf"), Buffer.from(pdf.result.data, "base64"));
  ws.close();
  console.log("wrote laporan.pdf");
} finally {
  proc.kill();
}
