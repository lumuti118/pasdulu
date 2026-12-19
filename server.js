"use strict";
/* PasDulu server. Zero dependencies, Node 18+.  node server.js  -> :8787
   The Clothsy key (when it exists) stays in this process's environment. */
const http = require("http"), fs = require("fs"), path = require("path");
const clothsy = require("./lib/clothsy");
const PORT = process.env.PORT || 8787;
const liveUse = new Map(); // ip -> live try-ons started (demo abuse guard)

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".png": "image/png" };
const send = (res, status, body, type = "application/json") => {
  res.writeHead(status, { "Content-Type": type, "Cache-Control": "no-store" });
  res.end(type === "application/json" ? JSON.stringify(body) : body);
};
const dataUrl = s => { const m = /^data:image\/(?:jpeg|png);base64,([A-Za-z0-9+/=]+)$/.exec(s || "");
  return m ? Buffer.from(m[1], "base64") : null; };

const handler = async (req, res) => {
  const url = new URL(req.url, "http://x");
  try {
    if (url.pathname === "/api/credits") return send(res, 200, await clothsy.credits());
    if (url.pathname === "/api/mock-result.svg") return send(res, 200, clothsy.mockSvg(), "image/svg+xml");
    if (url.pathname.startsWith("/api/tryon/") && req.method === "GET")
      return send(res, 200, await clothsy.poll(decodeURIComponent(url.pathname.slice(11))));
    if (url.pathname === "/api/tryon" && req.method === "POST") {
      let raw = ""; req.on("data", c => { raw += c; if (raw.length > 14e6) req.destroy(); });
      await new Promise(r => req.on("end", r));
      const b = JSON.parse(raw || "{}");
      if (clothsy.mode() === "live") {
        const ip = req.headers["x-forwarded-for"] || req.socket.remoteAddress;
        const n = (liveUse.get(ip) || 0) + 1; liveUse.set(ip, n);
        if (n > 3) return send(res, 429, { error: "Live try-on limit for this session reached. The size verdict is unlimited.", code: "RATE_LIMITED" });
      }
      return send(res, 202, await clothsy.start({
        person: dataUrl(b.person), garment: dataUrl(b.garment), title: b.title, consent: b.consent }));
    }
    const file = url.pathname === "/" ? "public/index.html"
      : url.pathname === "/size.js" ? "lib/size.js" : "public" + url.pathname;
    const full = path.join(__dirname, path.normalize(file));
    if (!fs.existsSync(full) && /^\/(demo-person|demo-garment)\.jpg$/.test(url.pathname))
      return send(res, 200, Buffer.from(require("./lib/demo-images.json")[url.pathname.slice(1)], "base64"), "image/jpeg");
    if (!full.startsWith(__dirname) || !fs.existsSync(full) || fs.statSync(full).isDirectory())
      return send(res, 404, { error: "Not found" });
    return send(res, 200, fs.readFileSync(full), TYPES[path.extname(full)] || "text/plain");
  } catch (e) { return send(res, e.status || 500, { error: e.message, code: e.code || "INTERNAL_ERROR" }); }
};
if (require.main === module) http.createServer(handler).listen(PORT, () => console.log(`PasDulu on http://localhost:${PORT}  (Clothsy mode: ${clothsy.mode()})`));
module.exports = handler;
