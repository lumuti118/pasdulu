"use strict";
/* PasDulu UI. The size engine (size.js) is the same file the test suite runs. */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]));
let lang = "en", listing = null, rec = null, personImg = null, garmentImg = null;

const SAMPLES = [
  { name: { en: "Messy gamis listing", id: "Listing gamis kacau" }, product: "Gamis Rayon Sage Busui",
    text: "GAMIS RAYON PREMIUM busui friendly ✨ LD 110 PB 135 allsize fit to XL, muat BB 40-70kg, toleransi 2-3 cm, bahan adem jatuh, kancing depan" },
  { name: { en: "Three sizes, one line", id: "Tiga ukuran sebaris" }, product: "Kemeja Katun Oversize",
    text: "Kemeja katun poplin M LD 96 PB 68, L LD 104 PB 70, XL LD 112 PB 72 toleransi 2 cm" },
  { name: { en: "The lying listing", id: "Listing yang bohong" }, product: "Gamis Allsize Jumbo",
    text: "Gamis allsize jumbo LD 100 PB 130 muat BB 40-80kg!! bahan wolfis" },
  { name: { en: "Live try-on shirt", id: "Kemeja try-on live" }, product: "Kemeja Olive Saku Batik",
    text: "Kemeja pria olive saku batik lengan pendek LD 108 PB 72 bahan katun linen toleransi 1-2 cm" },
];
const T = {
  en: { h1: `Size first.<br><em>Try-on second.</em>`,
    lede: "Indonesia's small clothing sellers don't have size systems — they have text. “LD 110, PB 135, allsize, BB 40–70 kg.” PasDulu turns that text into an honest size verdict, and only then spends one Clothsy try-on to show the look.",
    truth: "A try-on image cannot tell you if it fits. M and XL both look perfect in it. So the measurements decide — and the try-on credit stays locked until they pass.",
    foot: "PasDulu · HackTheFashion Global'26 · Try-on by Clothsy AI · Demo listings are synthetic, in the exact shape of real ones. Demo person and garment are synthetic AI-generated images; no real person is depicted.",
    s1: "Step 1 · The seller's text", s1h: "Paste the listing, exactly as written", product: "Product name",
    listing: "Size text from the listing (LD = garment chest, PB = length)", parse: "Read the sizes",
    share: "Copy this fitting link (for the seller's bio / chat)", copied: "Copied ✓",
    size: "Size", s2: "Step 2 · The buyer", s2h: "Three questions. No tape measure required.",
    height: "Height (cm)", weight: "Weight (kg)", pref: "I like my clothes…",
    fitted: "Close-fitting", regular: "Regular", loose: "Loose / modest",
    fav: "Optional, but powerful: LD of a garment that fits you well (cm)",
    chest: "Optional: your chest measurement (cm)", judge: "Give me the verdict",
    conf: c => `confidence: ${c}`, best: "best match",
    v: { fit: "FITS", risky: "RISKY", dont: "DO NOT BUY" },
    s3: "Step 3 · The look", s3h: "Now — and only now — the Clothsy try-on",
    locked: "Try-on locked. The measurements did not pass, so we refuse to burn a credit making a wrong size look beautiful. Fix the size first — add a favourite-garment LD for a sharper verdict, or pick another listing.",
    unlocked: "Measurements pass. One credit will show you the look.",
    consent: "I am 18 or older and I agree that my photo is sent to Clothsy AI to generate this try-on. Uploaded files are deleted by the service within 35 days; PasDulu does not store my photo.",
    person: "Your photo (one adult, facing the camera)", garment: "Garment photo (one item)",
    demo: "No photo handy? Use synthetic demo images", go: "Try it on (1 credit)",
    working: "Clothsy is working… most results land in under 30 seconds.",
    aiLabel: "AI preview of the look. The size verdict above comes from measurements, not from this image.",
    s4: "Step 4 · Close the sale", s4h: "Send the seller an order, not a question",
    phone: "Seller's WhatsApp (optional, e.g. 62812… — leave empty to just copy)",
    copy: "Copy order text", wa: "Open WhatsApp", credits: m => `Clothsy mode: ${m.mode} · credits: ${m.credits}`,
    preflight: "Photo check", dark: "That photo is very dark — the try-on will struggle. Retake it in daylight and save the credit.",
    small: "That photo is small. A clearer, full-length photo gives a much better result.",
    okPhoto: "Photo looks usable ✓ (resized to 1600 px, EXIF/GPS stripped in your browser)" },
  id: { h1: `Ukuran dulu.<br><em>Try-on kemudian.</em>`,
    lede: "Penjual baju kecil Indonesia tidak punya sistem ukuran — mereka punya teks. “LD 110, PB 135, allsize, BB 40–70 kg.” PasDulu mengubah teks itu jadi vonis ukuran yang jujur, baru membakar satu kredit Clothsy untuk melihat tampilannya.",
    truth: "Gambar try-on tidak bisa bilang pas atau tidak. M dan XL sama-sama terlihat sempurna. Jadi ukuran yang memutuskan — dan kredit try-on terkunci sampai ukurannya lolos.",
    foot: "PasDulu · HackTheFashion Global'26 · Try-on oleh Clothsy AI · Listing demo sintetis, persis bentuk listing asli. Tidak ada foto orang asli di dalam aplikasi.",
    s1: "Langkah 1 · Teks penjual", s1h: "Tempel listing-nya, apa adanya", product: "Nama produk",
    listing: "Teks ukuran dari listing (LD = lingkar dada, PB = panjang baju)", parse: "Baca ukurannya",
    share: "Salin link fitting ini (buat bio / chat penjual)", copied: "Tersalin ✓",
    size: "Ukuran", s2: "Langkah 2 · Pembeli", s2h: "Tiga pertanyaan. Tanpa meteran.",
    height: "Tinggi (cm)", weight: "Berat (kg)", pref: "Aku suka baju yang…",
    fitted: "Pas badan", regular: "Biasa", loose: "Longgar / syar'i",
    fav: "Opsional, tapi ampuh: LD baju yang paling pas di rumah (cm)",
    chest: "Opsional: lingkar dada badanmu (cm)", judge: "Beri vonisnya",
    conf: c => `keyakinan: ${c === "high" ? "tinggi" : "sedang"}`, best: "paling pas",
    v: { fit: "PAS", risky: "RAGU", dont: "JANGAN BELI" },
    s3: "Langkah 3 · Tampilannya", s3h: "Baru sekarang — try-on Clothsy",
    locked: "Try-on terkunci. Ukurannya tidak lolos, jadi kami menolak membakar kredit untuk membuat ukuran yang salah terlihat cantik. Bereskan ukurannya dulu — isi LD baju favorit biar vonis lebih tajam, atau pilih listing lain.",
    unlocked: "Ukuran lolos. Satu kredit untuk melihat tampilannya.",
    consent: "Saya berusia 18 tahun ke atas dan setuju foto saya dikirim ke Clothsy AI untuk membuat try-on ini. File upload dihapus layanan paling lambat 35 hari; PasDulu tidak menyimpan foto saya.",
    person: "Fotomu (satu orang dewasa, hadap kamera)", garment: "Foto garment (satu item)",
    demo: "Tidak ada foto? Pakai gambar demo sintetis", go: "Coba pakai (1 kredit)",
    working: "Clothsy sedang bekerja… kebanyakan hasil di bawah 30 detik.",
    aiLabel: "Pratinjau AI untuk tampilannya. Vonis ukuran di atas dari angka, bukan dari gambar ini.",
    s4: "Langkah 4 · Tutup penjualan", s4h: "Kirim pesanan ke penjual, bukan pertanyaan",
    phone: "WhatsApp penjual (opsional, mis. 62812… — kosongkan untuk salin saja)",
    copy: "Salin teks pesanan", wa: "Buka WhatsApp", credits: m => `Mode Clothsy: ${m.mode} · kredit: ${m.credits}`,
    preflight: "Cek foto", dark: "Foto itu gelap sekali — try-on akan kesulitan. Foto ulang di cahaya siang, hemat kredit.",
    small: "Foto itu kecil. Foto yang jelas dan full-body hasilnya jauh lebih bagus.",
    okPhoto: "Foto layak ✓ (diubah ke 1600 px, EXIF/GPS dibuang di browser-mu)" },
};
const t = () => T[lang];

function render(keep) {
  const prev = keep ? { p: $("#product")?.value, x: $("#text")?.value, h: $("#h")?.value, w: $("#w")?.value } : {};
  $("#t-h1").innerHTML = t().h1; $("#t-lede").textContent = t().lede;
  $("#t-truth").textContent = t().truth; $("#t-foot").textContent = t().foot;
  document.documentElement.lang = lang;
  $("#l-en").classList.toggle("on", lang === "en"); $("#l-id").classList.toggle("on", lang === "id");
  $("#app").innerHTML = `
  <section><div class="step">${t().s1}</div><h2>${t().s1h}</h2>
    <div class="chips">${SAMPLES.map((s, i) => `<button class="chip" data-s="${i}">${esc(s.name[lang])}</button>`).join("")}</div>
    <label>${t().product}</label><input id="product" value="${esc(prev.p ?? SAMPLES[0].product)}">
    <label>${t().listing}</label><textarea id="text">${esc(prev.x ?? SAMPLES[0].text)}</textarea>
    <button class="cta" id="parse">${t().parse}</button><div id="parsed"></div>
    <button class="ghost" id="share">${t().share}</button></section>
  <section id="buyerSec" class="hidden"><div class="step">${t().s2}</div><h2>${t().s2h}</h2>
    <div class="row"><div><label>${t().height}</label><input id="h" type="number" value="${esc(prev.h ?? 160)}"></div>
    <div><label>${t().weight}</label><input id="w" type="number" value="${esc(prev.w ?? 65)}"></div></div>
    <label>${t().pref}</label><select id="pref">
      <option value="fitted">${t().fitted}</option><option value="regular" selected>${t().regular}</option>
      <option value="loose">${t().loose}</option></select>
    <div class="row"><div><label>${t().fav}</label><input id="fav" type="number" placeholder="—"></div>
    <div><label>${t().chest}</label><input id="chest" type="number" placeholder="—"></div></div>
    <button class="cta" id="judge">${t().judge}</button><div id="verdict"></div></section>
  <div id="rest"></div>`;
  document.querySelectorAll("[data-s]").forEach(b => b.onclick = () => {
    const s = SAMPLES[+b.dataset.s]; $("#product").value = s.product; $("#text").value = s.text; doParse(); });
  $("#parse").onclick = doParse; $("#judge").onclick = doJudge;
  $("#share").onclick = async e => {
    const data = btoa(unescape(encodeURIComponent(JSON.stringify({ p: $("#product").value, x: $("#text").value }))));
    await navigator.clipboard.writeText(location.origin + location.pathname + "#s=" + data);
    e.target.textContent = t().copied; };
  if (listing) { doParse(true); if (rec) doJudge(); }
}

function doParse(silent) {
  listing = PasDulu.parseListing($("#text").value); rec = null; $("#rest").innerHTML = "";
  $("#parsed").innerHTML =
    (listing.sizes.length ? `<table><tr><th>${t().size}</th><th>LD</th><th>PB</th></tr>
      ${listing.sizes.map(s => `<tr><td><b>${esc(s.label)}</b></td><td>${s.ld}${s.ldMax ? "–" + s.ldMax : ""} cm</td><td>${s.pb ? s.pb + " cm" : "—"}</td></tr>`).join("")}</table>
      <p class="small">${esc(listing.category)}${listing.fabric ? " · " + esc(listing.fabric.key) : ""}${listing.tolerance ? ` · ±${listing.tolerance} cm` : ""}${listing.bb?.max ? ` · BB ≤${listing.bb.max} kg` : ""}</p>` : "")
    + listing.warnings.map(w => `<div class="note ${w.level}">${esc(w[lang])}</div>`).join("");
  $("#buyerSec").classList.toggle("hidden", !listing.sizes.length);
  if (!silent) $("#verdict").innerHTML = "";
}
const buyer = () => ({ height: +$("#h").value, weight: +$("#w").value, preference: $("#pref").value,
  favouriteLD: +$("#fav").value || null, chest: +$("#chest").value || null });

function doJudge() {
  rec = PasDulu.recommend(listing, buyer());
  $("#verdict").innerHTML = `<div class="headline ${rec.verdict}">${esc(rec.headline[lang])}</div>` +
    rec.results.map(r => `<div class="sizecard ${r === rec.best ? "best" : ""}">
      <b>${esc(r.label)}</b> · LD ${r.ld} cm${r.pb ? ` · PB ${r.pb} cm` : ""}
      <span class="badge b-${r.verdict}">${t().v[r.verdict]}</span>
      <span class="small">${r === rec.best && r.verdict === "fit" ? t().best + " · " : ""}${t().conf(r.confidence)}</span>
      <ul>${r.reasons.map(x => `<li class="${x.level}">${esc(x[lang])}</li>`).join("")}</ul></div>`).join("");
  renderTryOn(); renderOrder();
}

function renderTryOn() {
  const el = document.createElement("section"); el.id = "tryon";
  if (!rec.tryOnUnlocked) {
    el.innerHTML = `<div class="step">${t().s3}</div><h2>${t().s3h}</h2>
      <div class="note error locked">🔒 ${t().locked}</div>`;
  } else {
    el.innerHTML = `<div class="step">${t().s3}</div><h2>${t().s3h}</h2>
      <div class="note good">✓ ${t().unlocked} <span class="small" id="credits"></span></div>
      <label>${t().person}</label><input type="file" id="pf" accept="image/*"><div id="pnote"></div>
      <label>${t().garment}</label><input type="file" id="gf" accept="image/*">
      <button class="ghost" id="demo">${t().demo}</button>
      <label class="check"><input type="checkbox" id="consent"><span>${t().consent}</span></label>
      <button class="cta" id="go" disabled>${t().go}</button><div id="result"></div>`;
  }
  $("#rest").innerHTML = ""; $("#rest").appendChild(el);
  if (!rec.tryOnUnlocked) return;
  fetch("/api/credits").then(r => r.json()).then(m => $("#credits").textContent = "· " + t().credits(m)).catch(() => {});
  const ready = () => $("#go").disabled = !(personImg && garmentImg && $("#consent").checked);
  $("#consent").onchange = ready;
  $("#pf").onchange = async e => { personImg = await prep(e.target.files[0], "#pnote"); ready(); };
  $("#gf").onchange = async e => { garmentImg = await prep(e.target.files[0]); ready(); };
  $("#demo").onclick = async () => {
    [personImg, garmentImg] = await Promise.all([synthetic("person"), synthetic("garment")]);
    $("#pnote").innerHTML = `<div class="note info">Demo person and garment are synthetic AI-generated images created by us; no real person is depicted.<br>
      <img src="/demo-person.jpg" alt="Synthetic demo person" style="width:31%;border-radius:10px;margin-top:8px">
      <img src="/demo-garment.jpg" alt="Synthetic demo garment" style="width:31%;border-radius:10px;margin-top:8px"></div>`; ready(); };
  $("#go").onclick = runTryOn;
}

/* Preflight BEFORE a credit burns: decode, strip EXIF, 1600px JPEG,
   and refuse photos the API would only waste a credit on. */
async function prep(file, noteSel) {
  if (!file) return null;
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = bmp.width * scale; c.height = bmp.height * scale;
  const g = c.getContext("2d"); g.drawImage(bmp, 0, 0, c.width, c.height);
  const px = g.getImageData(0, 0, Math.min(80, c.width), Math.min(80, c.height)).data;
  let lum = 0; for (let i = 0; i < px.length; i += 4) lum += (px[i] + px[i+1] + px[i+2]) / 3;
  lum /= px.length / 4;
  if (noteSel) $(noteSel).innerHTML = `<div class="note ${lum < 35 ? "warn" : "info"}">${
    lum < 35 ? t().dark : Math.max(bmp.width, bmp.height) < 600 ? t().small : t().okPhoto}</div>`;
  return lum < 18 ? null : c.toDataURL("image/jpeg", 0.86);
}
/* Bundled demo pair: synthetic AI-generated images created by us.
   No real person, no brand/logo. Same pair as the live smoke test,
   so a judge can reproduce the demo in one click (repeat pairs are
   served from the server hash cache at 0 credits). */
async function synthetic(kind) {
  const blob = await (await fetch(kind === "person" ? "/demo-person.jpg" : "/demo-garment.jpg")).blob();
  return await new Promise(res => { const f = new FileReader(); f.onload = () => res(f.result); f.readAsDataURL(blob); });
}

async function runTryOn() {
  $("#go").disabled = true; $("#result").innerHTML = `<div class="note info">${t().working}</div>`;
  const t0 = Date.now();
  try {
    const r = await fetch("/api/tryon", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ person: personImg, garment: garmentImg, title: $("#product").value, consent: true }) });
    let job = await r.json();
    if (!r.ok) throw new Error(job.error || r.status);
    while (job.status === "pending" && Date.now() - t0 < 180000) {
      await new Promise(s => setTimeout(s, 3000));
      job = await (await fetch("/api/tryon/" + job.id)).json();
    }
    $("#result").innerHTML = job.status === "success"
      ? `<img class="result" src="${esc(job.resultUrl)}" alt="AI try-on preview">
         <p class="small"><b>${t().aiLabel}</b><br>Mode: ${job.mode}${job.cached ? " · cached, 0 credits" : ""}${
           job.latencySeconds != null ? ` · ${job.latencySeconds}s` : ""}</p>`
      : `<div class="note error">${esc(job.message || "Failed — credit refunded.")}</div>`;
  } catch (e) { $("#result").innerHTML = `<div class="note error">${esc(e.message)}</div>`; }
  $("#go").disabled = false;
}

function renderOrder() {
  if (!rec.best || rec.verdict === "dont") return;
  const text = PasDulu.whatsappText({ product: $("#product").value, listing, rec, buyer: buyer(), lang });
  const el = document.createElement("section");
  el.innerHTML = `<div class="step">${t().s4}</div><h2>${t().s4h}</h2><pre id="order">${esc(text)}</pre>
    <label>${t().phone}</label><input id="phone" inputmode="tel" placeholder="628…">
    <button class="cta" id="wa">${t().wa}</button><button class="ghost" id="copy">${t().copy}</button>`;
  $("#rest").appendChild(el);
  $("#copy").onclick = async e => { await navigator.clipboard.writeText(text); e.target.textContent = t().copied; };
  $("#wa").onclick = () => { const d = $("#phone").value.replace(/\D/g, "");
    open((d ? `https://wa.me/${d}` : "https://api.whatsapp.com/send") + "?text=" + encodeURIComponent(text), "_blank"); };
}

$("#l-en").onclick = () => { lang = "en"; render(true); };
$("#l-id").onclick = () => { lang = "id"; render(true); };
render();
if (location.hash.startsWith("#s=")) {
  try { const d = JSON.parse(decodeURIComponent(escape(atob(location.hash.slice(3)))));
    $("#product").value = d.p; $("#text").value = d.x; } catch {}
}
doParse();

/* Deep links for judges/screenshots: ?demo=fit | dont | sizes | shirt
   "shirt" is the coherent live path: the exact listing whose synthetic
   garment was tried on in the live smoke test. */
const demo = new URLSearchParams(location.search).get("demo");
if (demo) {
  const s = SAMPLES[demo === "dont" ? 2 : demo === "sizes" ? 1 : demo === "shirt" ? 3 : 0];
  $("#product").value = s.product; $("#text").value = s.text; doParse();
  if (demo === "dont") $("#w").value = 80;
  if (demo === "shirt") { $("#h").value = 172; $("#w").value = 65; $("#fav").value = 106; $("#chest").value = 94; }
  doJudge();
}
