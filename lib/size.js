"use strict";
/* PasDulu size engine.
   Indonesia's small sellers don't publish size systems, they publish text:
   "LD 110 PB 135 allsize fit to XL BB 40-70kg toleransi 2-3 cm".
   This module (1) parses that text deterministically, (2) flags listings
   that contradict themselves, (3) gives an explainable verdict per size.
   It never guesses silently: unreadable input becomes a warning, estimates
   carry their error bar, and "do not buy this" is a valid answer.
   No dependencies. Runs in Node (tests/server) and the browser (window.PasDulu). */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.PasDulu = factory();
})(typeof self !== "undefined" ? self : this, function () {

  const num = s => parseFloat(String(s).replace(",", "."));
  const round = n => Math.round(n * 10) / 10;

  // Stretch is a property of the cloth, not a vibe. bonus = extra chest room
  // (cm) the fabric realistically gives before it looks strained.
  const FABRICS = [
    { key: "spandex", re: /spandex|elastane|lycra/, stretch: "high", bonus: 8 },
    { key: "knit",    re: /\bknit\b|rajut|jersey|melar|stretch|scuba|waffle/, stretch: "high", bonus: 6 },
    { key: "crinkle", re: /crinkle|crincle|airflow/, stretch: "low", bonus: 2 },
    { key: "rayon",   re: /rayon|viscose|twill/, stretch: "none", bonus: 0 },
    { key: "ceruti",  re: /ceruti|ceruty|chiffon|sifon/, stretch: "none", bonus: 0 },
    { key: "satin",   re: /satin|silk|sutra|velvet/, stretch: "none", bonus: 0 },
    { key: "cotton",  re: /katun|cotton|combed|poplin|linen/, stretch: "none", bonus: 0 },
    { key: "crepe/wolfis", re: /toyobo|madam|crepe|moscrepe|wolfis|wollycrepe/, stretch: "none", bonus: 0 },
    { key: "denim",   re: /denim|jeans|canvas|kanvas/, stretch: "none", bonus: 0 },
  ];

  function detectCategory(t) {
    if (/gamis|abaya|dress|gaun|long ?dress|midi/.test(t)) return /midi/.test(t) ? "midi" : "dress";
    if (/tunik|tunic/.test(t)) return "tunic";
    if (/kaos|t-?shirt|tee\b|oversize tee/.test(t)) return "tee";
    if (/kemeja|blouse|blus|atasan|shirt|top\b|outer|kardigan|cardigan/.test(t)) return "top";
    return "top";
  }

  // LD = lingkar dada garment. Also written "lingkar dada", "LD:", "LD ±110",
  // "LD 100-110 (melar)", "LD 102,5". A range means the cloth stretches to it.
  function findLD(t) {
    const m = t.match(/(?:\bld\b|lingkar\s*dada)\s*[:=]?\s*[±~]?\s*(\d{2,3}(?:[.,]\d)?)\s*(?:[-–—]|s\/d|sampai)?\s*(\d{2,3}(?:[.,]\d)?)?/);
    if (!m) return null;
    const a = num(m[1]), b = m[2] ? num(m[2]) : null;
    if (a < 60 || a > 180) return null;              // not a chest measurement
    return { ld: a, ldMax: b && b > a && b <= 200 ? b : null };
  }
  function findPB(t) {
    // PB / panjang baju|gamis / pjg / panjang — but never "panjang lengan"
    const m = t.match(/(?:\bpb\b|panjang\s*(?:baju|gamis|dress|atasan)?|\bpjg\b|\bpj\b)\s*[:=]?\s*[±~]?\s*(\d{2,3}(?:[.,]\d)?)(?!\s*(?:cm\s*)?lengan)/)
      || t.match(/\bpanjang\b(?!\s*lengan)\s*[:=]?\s*[±~]?\s*(\d{2,3}(?:[.,]\d)?)/);
    if (!m) return null;
    const v = num(m[1]); return v >= 35 && v <= 170 ? v : null;
  }
  function findField(t, re, lo, hi) {
    const m = t.match(re); if (!m) return null;
    const v = num(m[1]); return v >= lo && v <= hi ? v : null;
  }

  const LABELS = ["5xl","4xl","3xl","xxxl","xxl","2xl","xl","xs","s","m","l","jumbo","allsize","all size","standar","standard"];

  function parseListing(raw) {
    const original = String(raw || "");
    const t = " " + original.toLowerCase().replace(/[•·|/]+/g, m => m === "/" ? m : " ") + " ";
    const warnings = [];
    const category = detectCategory(t);
    const fabric = FABRICS.find(f => f.re.test(t)) || null;

    const tol = t.match(/toleransi\s*[±]?\s*(\d(?:[.,]\d)?)\s*(?:[-–—]|s\/d)?\s*(\d(?:[.,]\d)?)?\s*cm/);
    const tolerance = tol ? Math.max(num(tol[1]), tol[2] ? num(tol[2]) : 0) : 0;

    let bb = null;
    let m = t.match(/\bbb\b\s*[:=]?\s*(\d{2,3})\s*(?:[-–—]|s\/d|sampai|sd)\s*(\d{2,3})/)
         || t.match(/berat\s*badan\s*(\d{2,3})\s*(?:[-–—]|s\/d|sampai)\s*(\d{2,3})/);
    if (m) bb = { min: +m[1], max: +m[2] };
    else if ((m = t.match(/\bbb\b\s*(?:max|maks|maksimal|s\/d|sampai|hingga)?\s*[:=]?\s*(\d{2,3})\s*kg/) || t.match(/muat\s*(?:bb\s*)?(?:sampai\s*)?(\d{2,3})\s*kg/)))
      bb = { min: null, max: +m[1] };

    const fitTo = (t.match(/fit\s*to\s*(3xl|xxl|xl|l|m|s)\b/) || [])[1] || null;
    const busui = /busui|menyusui|kancing\s*depan|resleting\s*depan/.test(t);

    /* Split into size segments. A label only counts if its segment contains
       an LD, and "fit to XL" is a claim, not a size row. */
    const labelRe = new RegExp("\\b(" + LABELS.join("|").replace(/ /g, "\\s*") + ")\\b", "g");
    const hits = [];
    let lm;
    while ((lm = labelRe.exec(t))) {
      const before = t.slice(Math.max(0, lm.index - 12), lm.index);
      if (/fit\s*to\s*$|sampai\s*$|hingga\s*$/.test(before)) continue;
      if (/^\s*(cm|kg)\b/.test(t.slice(lm.index + lm[0].length))) continue;
      hits.push({ label: lm[1].replace(/\s+/g, ""), index: lm.index });
    }
    const sizes = [], seen = new Set();
    hits.forEach((h, i) => {
      const seg = t.slice(h.index, i + 1 < hits.length ? hits[i + 1].index : undefined);
      const ld = findLD(seg);
      if (!ld || seen.has(h.label)) return;
      seen.add(h.label);
      sizes.push({ label: h.label === "allsize" ? "All size" : h.label.toUpperCase(),
        ...ld, pb: findPB(seg),
        lp: findField(seg, /(?:\blp\b|lingkar\s*pinggang)\s*[:=]?\s*[±~]?\s*(\d{2,3})/, 50, 180) });
    });

    if (!sizes.length) {
      const ld = findLD(t);
      if (ld) sizes.push({ label: /jumbo/.test(t) ? "Jumbo" : "All size", ...ld, pb: findPB(t),
        lp: findField(t, /(?:\blp\b|lingkar\s*pinggang)\s*[:=]?\s*[±~]?\s*(\d{2,3})/, 50, 180) });
    } else {
      // A shared PB written once, outside every segment, belongs to all rows.
      const sharedPB = findPB(t);
      sizes.forEach(s => { if (s.pb == null && sharedPB) s.pb = sharedPB; });
    }
    sizes.sort((a, b) => a.ld - b.ld);

    /* ---- the listing arguing with itself ---- */
    if (!sizes.length) warnings.push({ code: "no-ld", level: "error",
      id: "LD tidak ditemukan di teks. Tanpa lingkar dada, tidak ada vonis yang jujur — tanya penjual dulu.",
      en: "No LD (garment chest) in the text. Without it there is no honest verdict — ask the seller first." });
    if (sizes.length > 1 && /all\s*size|allsize/.test(t)) warnings.push({ code: "allsize-many", level: "warn",
      id: `Ditulis "allsize" tapi ada ${sizes.length} LD berbeda. Kami perlakukan sebagai ukuran terpisah.`,
      en: `Listed as "allsize" but ${sizes.length} different LD values are given. We treat them as separate sizes.` });
    if (sizes.length && sizes.every(s => s.pb == null)) warnings.push({ code: "no-pb", level: "warn",
      id: "PB (panjang) tidak ditulis. Pembeli tinggi pasti bertanya — dan kami tidak bisa menilai panjang.",
      en: "No PB (length) listed. Tall buyers will ask — and we cannot judge length." });
    if (bb && bb.max && sizes.length) {
      // What chest does the heaviest claimed buyer probably have? (160 cm ref)
      const chest = estimateChest(160, bb.max).chest;
      const room = Math.max(...sizes.map(s => (s.ldMax || s.ld))) + (fabric ? fabric.bonus : 0);
      if (room - chest < 4) warnings.push({ code: "bb-vs-ld", level: "warn",
        id: `Klaim muat BB ${bb.max} kg, tapi LD terbesar ${Math.max(...sizes.map(s=>s.ld))} cm hanya menyisakan ±${round(room-chest)} cm ruang dada untuk badan seberat itu. Pembeli di ujung atas kemungkinan sempit.`,
        en: `Claims to fit ${bb.max} kg, but the largest LD (${Math.max(...sizes.map(s=>s.ld))} cm) leaves only ±${round(room-chest)} cm of chest room for that body. Buyers at the top end will likely find it tight.` });
    }
    if (fitTo && sizes.length === 1) warnings.push({ code: "fit-to", level: "info",
      id: `"Fit to ${fitTo.toUpperCase()}" adalah klaim penjual, bukan ukuran. Vonis kami dari LD ${sizes[0].ld} cm.`,
      en: `"Fit to ${fitTo.toUpperCase()}" is a seller claim, not a size. Our verdict uses the LD ${sizes[0].ld} cm.` });
    if (tolerance >= 2) warnings.push({ code: "tolerance", level: "info",
      id: `Toleransi jahit ${tolerance} cm — vonis kami hitung juga kasus terburuknya.`,
      en: `${tolerance} cm sewing tolerance — our verdict also checks the worst case.` });
    if (!fabric) warnings.push({ code: "no-fabric", level: "info",
      id: "Bahan tidak terdeteksi, kami anggap tidak melar. Sebut bahannya biar vonis lebih tepat.",
      en: "Fabric not detected; we assume no stretch. Name the fabric for a sharper verdict." });

    return { category, fabric: fabric && { key: fabric.key, stretch: fabric.stretch, bonus: fabric.bonus },
      tolerance, bb, fitTo, busui, sizes, warnings, original };
  }

  /* Chest from height+weight is an ESTIMATE and is labelled as one.
     chest ≈ 48 + 1.8·BMI (+ small height term); ±5 cm for most adults.
     A tape measure or a favourite garment always beats it. */
  function estimateChest(heightCm, weightKg) {
    const bmi = weightKg / Math.pow(heightCm / 100, 2);
    return { chest: round(48 + 1.8 * bmi + 0.05 * (heightCm - 160)), error: 5, bmi: round(bmi) };
  }

  // Wanted chest room (garment LD − body chest), by how the buyer likes it.
  const EASE = { fitted: [4, 10], regular: [8, 16], loose: [14, 26] };
  const CAT_SHIFT = { dress: 4, midi: 4, tunic: 3, tee: 2, top: 0 }; // modest/long cuts wear looser

  function judgeSize(listing, size, buyer) {
    const reasons = [];
    const pref = EASE[buyer.preference] ? buyer.preference : "regular";
    const shift = CAT_SHIFT[listing.category] || 0;
    const [lo, hi] = EASE[pref].map(v => v + shift);
    const bonus = listing.fabric ? listing.fabric.bonus : 0;
    const effectiveLD = Math.max(size.ld + bonus, size.ldMax || 0);
    let score = 0, hard = null, risky = false;

    /* Signal A: favourite garment. Garment-vs-garment needs no body model. */
    let ease = null, confidence = "medium";
    if (buyer.favouriteLD) {
      confidence = "high";
      const d = round(size.ld - buyer.favouriteLD);
      reasons.push({ level: Math.abs(d) <= 4 ? "good" : d < 0 ? "bad" : "info",
        id: d === 0 ? `LD sama persis dengan baju favoritmu (${size.ld} cm).`
          : `LD ${size.ld} cm — ${Math.abs(d)} cm ${d > 0 ? "lebih longgar" : "lebih sempit"} dari baju favoritmu (${buyer.favouriteLD} cm).`,
        en: d === 0 ? `Exactly the LD of your favourite garment (${size.ld} cm).`
          : `LD ${size.ld} cm — ${Math.abs(d)} cm ${d > 0 ? "roomier" : "tighter"} than your favourite (${buyer.favouriteLD} cm).` });
      if (d <= -8 && bonus < 6) hard = "tighter-than-favourite";
      else if (d <= -5) risky = true;
      score += Math.abs(d) * 1.4;
    }

    /* Signal B: body chest — measured, or estimated with its error bar. */
    let chest = buyer.chest || null, error = buyer.chest ? 1 : 5;
    if (!chest && buyer.height && buyer.weight) chest = estimateChest(buyer.height, buyer.weight).chest;
    if (buyer.chest) confidence = "high";
    if (chest) {
      ease = round(effectiveLD - chest);
      const worst = round(size.ld - listing.tolerance + bonus - chest);
      const est = buyer.chest ? "" : " (perkiraan ±5 cm)";
      const estEn = buyer.chest ? "" : " (estimate ±5 cm)";
      if (ease < 2) { hard = hard || "too-tight";
        reasons.push({ level: "bad",
          id: `Ruang dada cuma ${ease} cm${est}. Baju ini akan menekan dada${bonus ? ", bahkan setelah bahan melar" : ""}.`,
          en: `Only ${ease} cm of chest room${estEn}. This will pull across the chest${bonus ? ", even after the fabric stretches" : ""}.` }); }
      else if (ease < lo) { risky = true;
        reasons.push({ level: "warn",
          id: `Ruang dada ${ease} cm${est} — lebih pas badan dari yang kamu suka (${lo}–${hi} cm).`,
          en: `${ease} cm of chest room${estEn} — closer-fitting than you like (${lo}–${hi} cm).` }); }
      else if (ease <= hi) reasons.push({ level: "good",
        id: `Ruang dada +${ease} cm${est} — di dalam rentang yang kamu suka (${lo}–${hi} cm).`,
        en: `+${ease} cm of chest room${estEn} — inside the range you like (${lo}–${hi} cm).` });
      else if (ease <= hi + 12) reasons.push({ level: "info",
        id: `Ruang dada +${ease} cm${est} — longgar/oversize. Bagus kalau memang itu gayanya.`,
        en: `+${ease} cm of chest room${estEn} — loose/oversized. Fine if that is the look.` });
      else { risky = true;
        reasons.push({ level: "warn",
          id: `Ruang dada +${ease} cm${est} — jauh lebih besar dari badanmu, bahu akan jatuh.`,
          en: `+${ease} cm of chest room${estEn} — far bigger than your body; shoulders will drop.` }); }
      if (listing.tolerance && worst < 6 && ease >= 2) { risky = true;
        reasons.push({ level: "warn",
          id: `Kalau toleransi jahit ${listing.tolerance} cm kena sisi buruk, ruang dada tinggal ${worst} cm.`,
          en: `If the ${listing.tolerance} cm sewing tolerance lands badly, chest room drops to ${worst} cm.` }); }
      if (!buyer.chest && !buyer.favouriteLD && ease >= 2 && ease < lo + 3) risky = true; // estimate near the tight edge
      score += ease < lo ? (lo - ease) * 2 : ease > hi ? (ease - hi) * 0.7 : 0;
    }
    if (bonus) reasons.push({ level: "info",
      id: `Bahan ${listing.fabric.key} melar — kami beri +${bonus} cm ruang realistis, bukan janji katalog.`,
      en: `${listing.fabric.key} stretches — we credit +${bonus} cm of realistic room, not the catalogue promise.` });

    /* Length, against the buyer's actual height. */
    let lengthNote = null;
    if (size.pb && buyer.height) {
      const H = buyer.height, pb = size.pb;
      if (listing.category === "dress") {
        const ankle = H - 24;
        if (pb < ankle - 18) { hard = hard || "dress-too-short"; lengthNote = { level: "bad",
          id: `PB ${pb} cm untuk tinggi ${H} cm: jatuh di betis, bukan mata kaki (±${ankle} cm). Kalau cari gamis panjang, jangan ambil.`,
          en: `PB ${pb} cm at ${H} cm tall lands mid-calf, not at the ankle (±${ankle} cm). If you want a full-length gamis, skip it.` }; }
        else if (pb > H - 8) { risky = true; lengthNote = { level: "warn",
          id: `PB ${pb} cm untuk tinggi ${H} cm akan menyapu lantai. Siap-siap permak ±${pb - ankle} cm.`,
          en: `PB ${pb} cm at ${H} cm tall will sweep the floor. Budget for hemming ±${pb - ankle} cm.` }; }
        else lengthNote = { level: "good",
          id: `PB ${pb} cm — jatuh di sekitar mata kaki untuk tinggi ${H} cm.`,
          en: `PB ${pb} cm — lands around the ankle at ${H} cm tall.` };
        score += Math.abs(pb - ankle) * 0.25;
      } else if (listing.category === "midi" || listing.category === "tunic") {
        lengthNote = { level: "info",
          id: `PB ${pb} cm untuk tinggi ${H} cm — ${pb > H * 0.72 ? "di bawah lutut" : pb > H * 0.55 ? "sekitar lutut" : "di atas lutut / tunik pendek"}.`,
          en: `PB ${pb} cm at ${H} cm tall — ${pb > H * 0.72 ? "below the knee" : pb > H * 0.55 ? "around the knee" : "above the knee / short tunic"}.` };
      } else {
        if (pb < H * 0.34) { risky = true; lengthNote = { level: "warn",
          id: `PB ${pb} cm itu crop untuk tinggi ${H} cm — perut bisa terlihat saat tangan naik.`,
          en: `PB ${pb} cm is a crop at ${H} cm tall — it will ride up when you raise your arms.` }; }
        else lengthNote = { level: "good",
          id: `PB ${pb} cm — panjang atasan normal untuk tinggi ${H} cm.`,
          en: `PB ${pb} cm — normal top length at ${H} cm tall.` };
      }
      reasons.push(lengthNote);
    } else if (!size.pb) reasons.push({ level: "warn",
      id: "Panjang tidak ditulis penjual — bagian ini tidak bisa kami jamin.",
      en: "The seller did not list length — we cannot vouch for it." });

    if (listing.bb && listing.bb.max && buyer.weight && buyer.weight > listing.bb.max)
      reasons.push({ level: "warn",
        id: `Beratmu ${buyer.weight} kg di atas klaim penjual (maks ${listing.bb.max} kg). Kami percaya LD, bukan klaim — tapi ini sinyal tambahan.`,
        en: `Your ${buyer.weight} kg is above the seller's claim (max ${listing.bb.max} kg). We trust the LD, not the claim — but it is another signal.` });

    const verdict = hard ? "dont" : risky ? "risky" : "fit";
    return { label: size.label, ld: size.ld, ldMax: size.ldMax, pb: size.pb, ease,
      verdict, hard, confidence, score: round(score + (hard ? 100 : 0) + (risky ? 6 : 0)), reasons };
  }

  function recommend(listing, buyer) {
    if (!listing.sizes.length) return { verdict: "unknown", best: null, results: [],
      headline: { id: "Tidak bisa divonis — LD tidak ada.", en: "No verdict possible — no LD listed." } };
    const results = listing.sizes.map(s => judgeSize(listing, s, buyer));
    const best = [...results].sort((a, b) => a.score - b.score)[0];
    const headline =
      best.verdict === "fit" ? { id: `Ambil ${best.label}.`, en: `Take the ${best.label}.` }
      : best.verdict === "risky" ? { id: `${best.label} paling dekat, tapi ragu. Baca alasannya sebelum bayar.`,
                                      en: `${best.label} is closest, but it is a gamble. Read why before you pay.` }
      : { id: "Jangan beli yang ini. Tidak ada ukuran yang pas untukmu.",
          en: "Do not buy this one. No listed size fits you." };
    // A try-on image cannot show fit — M and XL both look perfect in it.
    // So the credit is only unlocked when the measurements already pass.
    return { verdict: best.verdict, best, results, headline, tryOnUnlocked: best.verdict === "fit" };
  }

  function whatsappText({ product, listing, rec, buyer, lang }) {
    const b = rec.best, en = lang === "en";
    const lines = en
      ? [`Hi! I checked my size with PasDulu and want to order:`,
         `• Product: ${product || "(from your listing)"}`,
         `• Size: ${b.label} (LD ${b.ld} cm${b.pb ? `, PB ${b.pb} cm` : ""})`,
         b.ease != null ? `• Chest room: +${b.ease} cm` : null,
         `• My height/weight: ${buyer.height} cm / ${buyer.weight} kg`,
         `Is it in stock? Thank you!`]
      : [`Halo Kak! Saya sudah cek ukuran pakai PasDulu, mau pesan:`,
         `• Produk: ${product || "(dari listing Kakak)"}`,
         `• Ukuran: ${b.label} (LD ${b.ld} cm${b.pb ? `, PB ${b.pb} cm` : ""})`,
         b.ease != null ? `• Ruang dada: +${b.ease} cm` : null,
         `• Tinggi/BB saya: ${buyer.height} cm / ${buyer.weight} kg`,
         `Ready nggak Kak? Makasih!`];
    return lines.filter(Boolean).join("\n");
  }

  return { parseListing, estimateChest, judgeSize, recommend, whatsappText, EASE };
});
