"use strict";
/* PasDulu live smoke — DEFAULT BURNS NOTHING.
   Check only (0 credits, GET /account):
     CLOTHSY_API_KEY=... node scripts/smoke.js
   One real try-on (exactly 1 credit on success, refunded on failure):
     CLOTHSY_API_KEY=... node scripts/smoke.js --burn-1 --consent-adult \
       --person /path/adult-consented.jpg --garment /path/garment.jpg \
       --title "Gamis rayon LD 110 PB 135"
   Key: environment only, never printed. resultUrl (24h, tokened): never printed;
   the image is downloaded locally instead. Same pair re-run in-process must hit
   the adapter cache (0 extra credits). Docs verified 19 Dec 2026:
   api.clothsyai.fabricvton.com/api/v1, Bearer, POST /images JPEG/PNG <=4MB,
   POST /tryons consent:true + Idempotency-Key, poll 2-3s (60/min cap),
   most <30s, resultUrl 24h, failed = credit refunded. */
const fs = require("fs"), path = require("path");
process.env.CLOTHSY_MODE = "live";
const clothsy = require("../lib/clothsy");
const arg = n => { const i = process.argv.indexOf(n); return i > -1 ? process.argv[i + 1] : null; };
const has = n => process.argv.includes(n);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const die = m => { console.error("STOP:", m); process.exit(2); };

(async () => {
  if (!process.env.CLOTHSY_API_KEY) die("CLOTHSY_API_KEY not in env (inject it, do not paste it into files/chat)");
  const before = await clothsy.credits();               // GET /account — 0 credits
  console.log(JSON.stringify({ step: "account", credits: before.credits, scope: before.scope, mode: before.mode }));
  if (!has("--burn-1")) { console.log("CHECK ONLY — 0 credits burned. Add --burn-1 + images + --consent-adult for one try-on."); return; }

  if (!has("--consent-adult")) die("--consent-adult required: person is 18+ and agreed to Clothsy processing (or organizer sample / disclosed synthetic)");
  const p = arg("--person"), g = arg("--garment");
  if (!p || !g) die("--person and --garment paths required");
  const person = fs.readFileSync(p), garment = fs.readFileSync(g);
  clothsy.checkImage(person, "person"); clothsy.checkImage(garment, "garment");
  if (before.credits <= 5) die(`credits ${before.credits} at/below floor 5 — keep them for judging`);
  const title = arg("--title") || "PasDulu smoke garment";

  const t0 = Date.now();
  let job = await clothsy.start({ person, garment, title, consent: true });
  while (job.status === "pending" && Date.now() - t0 < 180000) { await sleep(3000); job = await clothsy.poll(job.id); }
  const latency = Math.round((Date.now() - t0) / 100) / 10;
  if (job.status === "pending") die(`still pending after ${latency}s, job ${job.id} — do NOT start another (idempotency); poll this one later`);

  let saved = null;
  if (job.status === "success" && job.resultUrl) {
    const r = await fetch(job.resultUrl); if (!r.ok) die("result download HTTP " + r.status);
    const buf = Buffer.from(await r.arrayBuffer());
    const ext = (r.headers.get("content-type") || "").includes("png") ? "png" : "jpg";
    fs.mkdirSync(path.join(__dirname, "..", "shots", "live"), { recursive: true });
    saved = path.join(__dirname, "..", "shots", "live", `smoke-${Date.now()}.${ext}`);
    fs.writeFileSync(saved, buf);
    saved = { file: saved, bytes: buf.length, type: r.headers.get("content-type") };
  }
  const again = await clothsy.start({ person, garment, title, consent: true }); // must be cache
  const after = await clothsy.credits();
  console.log(JSON.stringify({ status: job.status, message: job.message, code: job.code,
    latencySeconds: job.latencySeconds ?? latency, creditsBefore: before.credits,
    creditsAfter: after.credits, delta: before.credits - after.credits,
    cacheHit: !!again.cached, saved }, null, 2));
  if (job.status === "success" && before.credits - after.credits !== 1) console.error("WARN: delta != 1 — investigate before any more burns");
})().catch(e => { console.error("FAIL", e.code || "", e.message); process.exit(1); });
