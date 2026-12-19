"use strict";
const { test } = require("node:test");
const assert = require("node:assert");
const P = require("../lib/size");
const buyer = o => ({ height: 160, weight: 55, preference: "regular", ...o });

/* --- parser: real-shaped messy Indonesian listings (synthetic text) --- */
const cases = [
  ["Gamis rayon busui LD 110 PB 135 allsize fit to XL BB 40-70kg toleransi 2-3 cm", { cat:"dress", sizes:[[110,135]], tol:3, bbMax:70 }],
  ["Kemeja katun M LD 96 PB 68, L LD 102 PB 70, XL LD 108 PB 72", { sizes:[[96,68],[102,70],[108,72]] }],
  ["Kaos oversize cotton combed lingkar dada 120 panjang 72", { cat:"tee", sizes:[[120,72]] }],
  ["Atasan knit melar LD 100-115 PB 65 BB max 75kg", { sizes:[[100,65]], bbMax:75 }],
  ["Gamis ceruti LD: 105cm, pjg 138, muat BB 45 s/d 65", { sizes:[[105,138]], bbMax:65 }],
  ["Tunik toyobo LD 102,5 PB 95 toleransi 2 cm", { cat:"tunic", sizes:[[102.5,95]], tol:2 }],
  ["Ukuran S LD 92 M LD 98 L LD 104 panjang baju 70 bahan rayon", { sizes:[[92,70],[98,70],[104,70]] }],
  ["Dress midi satin LD ±108 PB 115", { cat:"midi", sizes:[[108,115]] }],
  ["Gamis jumbo ld 130 pb 140 bahan rayon premium", { sizes:[[130,140]] }],
  ["Kemeja denim XL LD 112 panjang lengan 60 PB 74", { sizes:[[112,74]] }],
  ["BLOUSE CRINKLE AIRFLOW LD=115 PB=70 BUSUI FRIENDLY", { sizes:[[115,70]] }],
  ["gamis wolfis ld 108 pb 137 bb 50 sampai 70", { sizes:[[108,137]], bbMax:70 }],
  ["Atasan scuba LD 98-110 PB 62", { sizes:[[98,62]] }],
  ["Kaos jersey L LD 104 XL LD 110 XXL LD 116 PB 73", { sizes:[[104,73],[110,73],[116,73]] }],
  ["Gamis rayon LD 110", { sizes:[[110,null]] }],
];
cases.forEach(([text, exp], i) => test(`parser #${i+1}: ${text.slice(0,42)}`, () => {
  const l = P.parseListing(text);
  assert.deepStrictEqual(l.sizes.map(s => [s.ld, s.pb]), exp.sizes);
  if (exp.cat) assert.strictEqual(l.category, exp.cat);
  if (exp.tol) assert.strictEqual(l.tolerance, exp.tol);
  if (exp.bbMax) assert.strictEqual(l.bb.max, exp.bbMax);
}));

test("no LD => error warning, no invented verdict", () => {
  const l = P.parseListing("Blouse cantik allsize jumbo bahan crinkle BB 70kg");
  assert.strictEqual(l.sizes.length, 0);
  assert.ok(l.warnings.some(w => w.code === "no-ld"));
  assert.strictEqual(P.recommend(l, buyer()).verdict, "unknown");
});
test("seller claim BB 80kg on LD 100 is flagged", () =>
  assert.ok(P.parseListing("Gamis LD 100 PB 130 BB 40-80kg allsize").warnings.some(w => w.code === "bb-vs-ld")));
test("'fit to XL' is a claim, not a size row", () => {
  const l = P.parseListing("Gamis rayon LD 110 PB 135 fit to XL");
  assert.strictEqual(l.sizes.length, 1); assert.strictEqual(l.fitTo, "xl");
});
test("missing PB is warned, not hidden", () =>
  assert.ok(P.parseListing("Gamis rayon LD 110").warnings.some(w => w.code === "no-pb")));
test("stretch range kept", () =>
  assert.strictEqual(P.parseListing("Atasan knit LD 100-115 PB 65").sizes[0].ldMax, 115));

/* --- verdicts --- */
test("fit: 65kg buyer, gamis LD110 PB135, try-on unlocked", () => {
  const r = P.recommend(P.parseListing("Gamis rayon LD 110 PB 135"), buyer({ weight: 65 }));
  assert.strictEqual(r.verdict, "fit"); assert.strictEqual(r.tryOnUnlocked, true);
});
test("brave no: 80kg vs LD100, try-on stays locked (credit saved)", () => {
  const r = P.recommend(P.parseListing("Gamis rayon LD 100 PB 135 BB 40-80kg"), buyer({ weight: 80 }));
  assert.strictEqual(r.verdict, "dont"); assert.strictEqual(r.tryOnUnlocked, false);
  assert.match(r.headline.en, /Do not buy/);
});
test("brave no: gamis too short for 175cm", () => {
  const r = P.recommend(P.parseListing("Gamis rayon LD 112 PB 130"), buyer({ height: 175, weight: 62 }));
  assert.strictEqual(r.verdict, "dont"); assert.strictEqual(r.best.hard, "dress-too-short");
});
test("risky: floor-sweeping length for 150cm", () =>
  assert.strictEqual(P.recommend(P.parseListing("Gamis rayon LD 108 PB 145"), buyer({ height: 150, weight: 52 })).verdict, "risky"));
test("picks L over M and XL", () => {
  const r = P.recommend(P.parseListing("Kemeja katun M LD 96 PB 68, L LD 104 PB 70, XL LD 118 PB 72"),
    buyer({ chest: 92 }));
  assert.strictEqual(r.best.label, "L"); assert.strictEqual(r.verdict, "fit");
});
test("knit stretch saves a borderline size; rayon does not", () => {
  const b = buyer({ chest: 98 });
  assert.strictEqual(P.recommend(P.parseListing("Atasan knit LD 100 PB 68"), b).verdict, "fit");
  assert.notStrictEqual(P.recommend(P.parseListing("Atasan rayon LD 100 PB 68"), b).verdict, "fit");
});
test("sewing tolerance worst case downgrades fit to risky", () =>
  assert.strictEqual(P.recommend(P.parseListing("Atasan katun LD 101 PB 68 toleransi 3 cm"), buyer({ chest: 93 })).verdict, "risky"));
test("favourite garment beats body model: 10cm tighter = dont", () => {
  const r = P.recommend(P.parseListing("Atasan katun LD 94 PB 68"), buyer({ favouriteLD: 104, weight: 48 }));
  assert.strictEqual(r.verdict, "dont"); assert.strictEqual(r.best.confidence, "high");
});
test("preference matters: same garment, loose lover vs fitted", () => {
  const l = P.parseListing("Atasan katun LD 100 PB 68");
  assert.strictEqual(P.recommend(l, buyer({ chest: 92, preference: "fitted" })).verdict, "fit");
  assert.strictEqual(P.recommend(l, buyer({ chest: 92, preference: "loose" })).verdict, "risky");
});
test("crop warning on a tall buyer", () =>
  assert.strictEqual(P.recommend(P.parseListing("Atasan katun LD 106 PB 52"), buyer({ height: 170, chest: 92 })).verdict, "risky"));
test("estimate is labelled with its error bar", () => {
  const r = P.recommend(P.parseListing("Gamis rayon LD 110 PB 135"), buyer({ weight: 65 }));
  assert.ok(r.best.reasons.some(x => /estimate ±5/.test(x.en)));
  assert.strictEqual(r.best.confidence, "medium");
});
test("measured chest = high confidence, no estimate label", () => {
  const r = P.recommend(P.parseListing("Gamis rayon LD 110 PB 135"), buyer({ chest: 94 }));
  assert.strictEqual(r.best.confidence, "high");
  assert.ok(!r.best.reasons.some(x => /estimate/.test(x.en)));
});
test("every reason exists in both languages", () => {
  const r = P.recommend(P.parseListing("Gamis rayon LD 110 PB 135 toleransi 3 cm"), buyer({ weight: 70 }));
  r.results.forEach(x => x.reasons.forEach(y => { assert.ok(y.id && y.en); }));
});
test("WhatsApp text carries size, LD/PB and no invented phone number", () => {
  const l = P.parseListing("Gamis rayon LD 110 PB 135"), b = buyer({ weight: 65 });
  const t = P.whatsappText({ product: "Gamis Rayon Sage", listing: l, rec: P.recommend(l, b), buyer: b, lang: "id" });
  assert.match(t, /LD 110/); assert.match(t, /PB 135/); assert.doesNotMatch(t, /\+62|08\d{8}/);
});
test("chest estimate sanity", () => {
  assert.ok(P.estimateChest(160, 50).chest > 80 && P.estimateChest(160, 50).chest < 90);
  assert.ok(P.estimateChest(160, 80).chest > 100);
});
