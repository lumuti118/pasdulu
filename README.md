# PasDulu — size first, try-on second

Indonesia's small clothing sellers don't have size systems. They have text:

> `GAMIS RAYON busui LD 110 PB 135 allsize fit to XL, muat BB 40-70kg, toleransi 2-3 cm`

Buyers guess, sellers answer *"Kak, BB 65 muat nggak?"* fifty times a day, and the wrong
size comes back — with the seller paying the shipping.

**A try-on image cannot tell you if it fits. M and XL both look perfect in it.**
PasDulu is built around that sentence:

1. **Parse the seller's text** — LD (garment chest), PB (length), ranges, `allsize`,
   `jumbo`, `fit to XL`, BB claims, sewing tolerance, fabric. Deterministic, no LLM,
   and it flags listings that contradict themselves ("claims 80 kg, but LD 100 leaves
   −4 cm of chest room").
2. **Give an explainable verdict** — chest room in centimetres, length against the
   buyer's real height, fabric stretch, tolerance worst case, ease preference.
   *"Do not buy this one"* is a valid answer. Estimates carry their ±5 cm error bar;
   a favourite garment's LD or a tape measure upgrades confidence to high.
3. **Only then, one Clothsy try-on.** The credit stays **locked** until the
   measurements pass. Photo preflight in the browser (dark/small photos refused,
   EXIF/GPS stripped, 1600 px JPEG), adult consent gate, hash cache so the same pair
   is never billed twice, credit floor so judging week never finds an empty app,
   real latency shown, result labelled: *"AI preview of the look. The size verdict
   comes from measurements, not from this image."*
4. **Close on WhatsApp** — the seller gets an order with size, LD/PB and chest room,
   not another question. Sellers get a shareable fitting link for their bio.

UI in English and Indonesian. Every PasDulu link is a Clothsy customer who never had
a website.

## Run it (no key, no dependencies)

```bash
node server.js          # http://localhost:8787   (Node 18+)
npm test                # 35 tests: parser + verdicts
```

Try `?demo=shirt` (the coherent live path), `?demo=dont`, `?demo=fit`, `?demo=sizes`.

## Verified live (19 Dec 2026)

One real Clothsy run through this exact adapter — not a mock:
**21.4 seconds, exactly 1 credit (20 → 19), 1152×2048 JPEG, and the repeat
pair was served from the hash cache at 0 credits.** The batik pocket, collar,
buttons, watch and identity all survived.

Screenshots: see the Devpost entry (live run card, locked verdict, fits, WhatsApp order).

> Demo person and garment are synthetic AI-generated images created by us;
> no real person is depicted. No brand, no logo, no stock photo. The same
> disclosed pair is bundled in the app ("Use synthetic demo images"), so a
> judge can reproduce the demo in one click. The image previews the *look*;
> the size verdict comes from measurements.

| Do not buy — try-on locked | FITS, high confidence | WhatsApp order |
|---|---|---|

Default mode is an **honest mock**: the try-on returns a clearly labelled synthetic
placeholder ("MOCK PREVIEW — not a Clothsy result"). Nothing in this repo pretends a
mock is a real result. Demo listings are synthetic text in the exact shape of real
ones; the bundled demo person/garment are disclosed synthetic AI-generated images.

## Live Clothsy

Server environment only — the key never reaches a browser or this repo:

```bash
CLOTHSY_MODE=live CLOTHSY_API_KEY=… CLOTHSY_CREDIT_FLOOR=5 node server.js
```

Adapter (`lib/clothsy.js`) follows the public docs
(<https://clothsyai.fabricvton.com/docs/api>): `POST /images` (JPEG/PNG ≤4 MB),
`POST /tryons` with `consent:true`, product title and a required `Idempotency-Key`
(the input hash, so retries can't double-bill), poll `GET /tryons/{id}` every 3 s,
`GET /account` for the credit floor. Errors branch on `code`. Live use is capped per
session; below the credit floor the try-on pauses and the size engine keeps working.

## What we do not claim

- No size-from-photo. No fit guarantee. Height+weight chest is an estimate (±5 cm)
  and is labelled as one everywhere it is used.
- Categories are the ones we can defend: gamis/dress, midi, tunic, tee, top.
- No users, testimonials or return statistics are invented.

## Layout

```
lib/size.js      parser + verdict engine (same file in browser and tests)
lib/clothsy.js   Clothsy adapter: mock / live, consent, cache, credit floor
server.js        zero-dependency Node server; key stays here
public/          mobile-first UI, EN/ID
test/            35 node:test cases
```

## Deploy ($0)

One Node process — job/cache state is in-memory, so do not run it
serverless/multi-instance. `render.yaml` is a ready Render Blueprint (free
plan, no card; ~1 minute cold start after idle). Set `CLOTHSY_API_KEY` in the
host dashboard only. `CLOTHSY_CREDIT_FLOOR` reserves credits before judging;
set it to `0` when judging starts or the reserve can never be spent.

## Licence

MIT — see `LICENSE`. The synthetic demo images are ours; the Clothsy name and
API belong to their owner.
