# London connectors — developer brief (no agreements required)

**Audience:** engineering  
**Goal:** ship the *easiest* path that advances London rails **without** signed vault contracts, licence flips, or live mint.  
**Hard gate:** `RESERVE_LIVE=false` everywhere. Never claim vaulted / redeemable metal in UI.

Founder does vendor RFIs separately (`docs/london-vendor-rfi-templates.md`). Developers do **not** wait on those replies to finish the work below.

---

## Already done (do not rebuild)

| Piece | Where |
|-------|--------|
| Live indicative quotes | `gold-api.com` + FX → `/auth/metal-quotes.php`, `PriceProvider` live adapter |
| Practice buy/sell UI | `/app/trade/` |
| Practice order machine | `POST /orders` → pay → allocate (mock); mint **403** |
| Mock custody | `CustodyProvider` mock; redeem refused as live |
| Admin metal orders | Admin → Metal orders |
| Fiat reservation (optional) | Stripe/PayPal checkout = **reservation only**, not vault |

---

## What to implement now (ordered, agreement-free)

### 1. Keep the honesty layer (1–2 h)

- Assert `RESERVE_LIVE` / `liveCustody` / `liveVault` stay **false** in API responses and Settings.
- Grep UI for “vaulted”, “redeemable”, “allocated London bar” — remove or gate behind certification copy.
- Trade ticket label: **London-linked spot** + “practice / allocation pending certification” (already mostly there — verify).

### 2. Harden Phase A quotes (half day)

- Backend: `PRICE_PROVIDER=live` documented in `services/backend/.env.example`.
- Website: keep client fallback chain (php → gold-api.com → mock).
- Add a small **admin or `/app/markets` health chip**: `kind`, `source`, `liveCustody: false`.
- Optional (still no custody): env hooks for `METALS_API_KEY` / `METALPRICE_API_KEY` as **quote-only** adapters behind a flag — leave unimplemented body if no key; do **not** block release on vendor reply.

### 3. Finish Phase B practice order UX (1–2 days)

Wire the **existing** stub end-to-end so founders can demo without partners:

1. Logged-in user on `/app/trade/` can create a **server** practice order (not only localStorage):  
   `POST /orders` → `quoted` → `POST .../pay` → `paid` → `POST .../allocate` → practice `allocated`.
2. Show order id + status on dashboard / transactions.
3. Admin metal-orders list refreshes those statuses.
4. `POST .../mint` must remain **403** with a clear JSON reason.
5. Add automated tests or a short `docs` curl script for the happy path + mint-forbidden path.

No BullionVault/Goldmoney/Brink’s SDK. Mock custody only.

### 4. Custody adapter seam (half day — no live partner)

- Keep interface: `allocate`, `confirmAllocation`, `reportReserves`, `redeem`.
- Mock returns fake bar ids / timestamps clearly tagged `practice: true`.
- Add a stub file e.g. `providers/custody/bullionvault.stub.ts` that **throws `NOT_CONFIGURED`** until env `CUSTODY_PROVIDER=bullionvault` **and** credentials exist — so plugging a sandbox later is a small PR, not a rewrite.
- Same pattern optional for `goldmoney`.

Do **not** call real partner APIs without keys + written founder OK.

### 5. Fiat reservation hygiene (if PSP keys exist)

- Checkout success → mark matching `MetalOrder` `paid` (if linked) and show “allocation pending certification”.
- Never mint BPC from webhook.
- Document test checklist (sandbox Stripe) in playbook — already partially there.

### 6. Phase C ledger = schema only (optional, <2 h)

- `ReserveLedgerEntry` (or equivalent) remains write-blocked while `RESERVE_LIVE=false`.
- No ZKP, no attestation UI claiming 1:1 vaulted.

### 7. Definition of done (ship this sprint)

- [ ] Demo: quote live/indicative → practice order → paid → allocated (mock) → mint 403  
- [ ] Demo: UI never says metal is vaulted/redeemable  
- [ ] `RESERVE_LIVE` false in admin + API  
- [ ] Stub custody provider files ready for future sandbox  
- [ ] Curl/script in `docs/` or `scripts/` for the practice order path  

**Out of scope until agreements:** live allocate, live redeem, BPC mint, `RESERVE_LIVE=true`, partner bar-list ingest, Responsible Sourcing claims, production vault marketing.

---

## Split of work (so nobody blocks)

| Who | Does |
|-----|------|
| **Developer** | Items 1–7 above (mock + quotes + practice order UX) |
| **Founder** | Pick `[COUNTRY]`; send RFIs from `docs/london-vendor-rfi-templates.md` via **public forms** from `contact@aurixapp.de` (BullionVault, Goldmoney first; Brink’s / Loomis / Malca-Amit for reporting; price APIs optional) |
| **Counsel** | BPC characterization + when `RESERVE_LIVE` may flip (not a sprint task) |

When a vendor returns **sandbox docs + keys**, open a follow-up ticket: “Wire `CustodyProvider` adapter X behind env; still keep mint/`RESERVE_LIVE` off until Step 12 of founder playbook.”

---

## One-line ask to paste to the developer

> Please implement the agreement-free London path: harden indicative quotes, wire the existing practice metal order machine into `/app/trade` + admin (quoted→paid→allocated, mint stays 403), keep mock custody + `RESERVE_LIVE=false`, and leave stub adapter files for BullionVault/Goldmoney that throw NOT_CONFIGURED until we have sandbox keys. Do not integrate live vault APIs or flip mint. Spec: `docs/london-connectors-developer-brief.md`.

---

## References

- Plan: `docs/london-gold-order-connectors.md`  
- Founder order of operations: `docs/london-connectors-founder-playbook.md`  
- RFI paste emails: `docs/london-vendor-rfi-templates.md`
