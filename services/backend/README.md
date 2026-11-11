# AURIX Backend (Orchestration Layer)

Express + TypeScript API. Currently an **in-memory mock** — no real
database, and no real vault/payment/KYC provider is integrated. It exists
to give the mobile app, web platform, and admin portal a realistic API
surface to build against.

AURIX does not custody funds, metals, crypto, or securities. In
production, this service layer orchestrates licensed third-party providers
(vaults, payment processors, brokers, KYC providers) and exposes a unified
API — it never becomes the source of truth for real balances.

## Running locally

```bash
npm install
cp .env.example .env
npm run dev      # http://localhost:4000
```

## What's implemented

- **Auth & Session Management (`/auth/*`):**
  - `POST /auth/register`, `POST /auth/login`, `POST /auth/google`, `POST /auth/logout`, `GET /auth/me`
  - Dual Bearer JWT header + `HttpOnly; SameSite=Lax` cookie (`aurix_access_token`)
  - Short-lived OAuth handoff code exchange (`POST /auth/handoff-code`, `POST /auth/exchange-code`)
  - Strict production `JWT_SECRET` requirement & env-gated bootstrap admin (`RISK-02`)
- **Double-Entry Atomic BPC Ledger (`/db/*`, `/wallet/*`):**
  - Drizzle ORM schema with PostgreSQL (`DATABASE_URL`) or in-process PGlite fallback
  - Integer atomic BPC units (`1 BPC = 0.0001g`, `10,000 BPC = 1g`) and fiat minor cents (`100 = $1.00`) preventing float drift
  - Double-entry balance invariant validation ($\sum \text{DEBIT} == \sum \text{CREDIT}$) and idempotency keys
- **Server-Authoritative Pricing & Quote Locks (`/market-data/*`, `/payments/*`):**
  - `POST /market-data/quotes` generates 30s TTL HMAC quotes (`RISK-01`)
  - Client-supplied prices on `POST /payments/buy` and `POST /payments/sell` are discarded
  - `POST /payments/topup` blocked in production (`ALLOW_DEV_TOPUP=true` required) (`RISK-04`)
- **KYC Enforcement Middleware (`/middleware/require-kyc.ts`):**
  - Gating `POST /payments/buy`, `/payments/sell`, `/wallet/transfer`, `/etfs/:ticker/buy`, `/etfs/:ticker/sell` with 403 on unverified accounts (`RISK-07`)
  - Configurable auto-approval timer (`KYC_AUTO_APPROVE=true`)
- **Inquiry Intake API (`/inquiries`):**
  - Unified intake for website investor, partner, business, contact, and waitlist submissions (`ADR-001`)
- **Role-Based Access Control (`requireRole`):**
  - Role hierarchy: `user` < `support` < `admin` < `super_admin`
- **ETF Catalog & Orders (`/etfs/*`):**
  - UCITS & US ETF catalog, live quotes, fractional buy/sell order tracking, watchlists

## What's explicitly not here yet

- Third-party licensed partner integrations (SumSub KYC, Stripe/Tap PSP, BullionVault PoR, DriveWealth broker) — scheduled for Stage 3
- AI service integration (`services/ai` fraud scoring & governance) — scheduled for Stage 2
- Redis cache cluster (currently in-memory quote & handoff stores)

## Planned services (per `docs/PRODUCT_PLAN.md` section 3 and 6)

- **Auth service** — authentication, sessions, 2FA/WebAuthn, device trust
- **User profile service**
- **KYC/AML orchestration service** — integrates SumSub / Onfido / Veriff / Persona
- **Wallet ledger service** — platform-state entitlement ledger, never custodies assets directly
- **Partner routing service** — vault, payment, crypto, and broker API integrations
- **Market data service** — live gold/silver/FX/crypto/stock prices
- **Payment service** — Stripe / PayPal / Adyen / Tap / Wise / Plaid / TrueLayer
- **Notification service**
- **Risk and AI monitoring service** — fraud detection, anomaly detection, AI governance/voting engine
- **Admin operations service**
- **Reporting and statements service**

Data principles: never store card PANs directly; never custody user money,
metals, or securities directly; always store partner transaction references;
reconcile all balances/statuses against provider APIs.
