"use client";

import Link from "next/link";
import { Container } from "@/components/Container";
import { Reveal } from "@/components/Reveal";
import { CtaBand } from "@/components/CtaBand";
import { AuthNavLink } from "@/components/AuthNavLink";
import { AUTH_REGISTER_HREF } from "@/lib/auth-urls";

const SCOPE_IN = [
  {
    title: "Stocks & ETFs",
    body: "Recorded in AURIX — not a live broker fill until licensed partners are activated.",
  },
  {
    title: "Gold & silver",
    body: "Order flow via Markets / Trade with fees on review. Vault allocation stays gated until custody is certified.",
  },
  {
    title: "Startup commitments",
    body: "Recorded high-risk commitments with mandatory risk acknowledgement. Escrow and live ROI tracking come later.",
  },
];

const SCOPE_LATER = [
  "Live brokerage (Alpaca / DriveWealth / IB-style)",
  "Bonds as a first-class product (optional — not required for this slice)",
  "Crowdfunding escrow protection & live ROI",
  "US retail brokerage / accreditation flows",
  "Live vault redeem, gold-backed lending as live credit, gift-card marketplace",
];

const MARKETS = [
  {
    title: "EU first (DACH)",
    body: "Home base for product, payroll Sachbezug, and retail framing. Default investor type: retail / non-professional.",
  },
  {
    title: "Gulf corridors",
    body: "Gold-as-a-Service send/pickup focus (SA · EG · KW · AE · QA) — practice until each corridor is licensed.",
  },
  {
    title: "US later",
    body: "Expansion market only. Not designed into this Phase 5 UI.",
  },
];

const LEGAL = [
  {
    title: "When is a transaction “final”?",
    body: "In this release: final means recorded in AURIX (status: recorded). It does not mean you own a settled security or vaulted metal. Later: submitted → settled with a partner.",
  },
  {
    title: "Cooling-off & refunds",
    body: "Practice / recorded entries do not move market assets — there is usually nothing to refund. If a card reservation is charged, refunds follow the payment provider and our terms. Statutory cooling-off for live EU products will be defined with counsel before go-live — we do not invent a period in the UI today.",
  },
  {
    title: "Cancellation",
    body: "Drafts can be discarded. After recorded, use “request cancel” — support flow, not an instant market unwind.",
  },
  {
    title: "Entity & licence",
    body: "AURIX is an orchestration layer (aurixapp.de) — not a vault custodian. We do not name a licence type in the product until counsel confirms. Copy uses “in certification / partner-activated.”",
  },
  {
    title: "Eligibility & limits",
    body: "Design assumes KYC tiers, soft per-order limits, and a hard risk acknowledgement for every startup commitment. Exact thresholds follow compliance.",
  },
  {
    title: "Wording we use",
    body: "“Record” for stocks, ETFs, and startups. “Buy” for metal practice with custody-gated honesty. Startup screens warn you may lose the entire commitment.",
  },
];

export default function InvestPage() {
  return (
    <>
      <section className="relative overflow-x-clip border-b border-white/10 bg-navy-deep text-white">
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse 70% 55% at 85% 0%, var(--glow-gold), transparent 55%), linear-gradient(165deg, #070a16 0%, #12162c 50%, #1a1830 100%)",
          }}
          aria-hidden
        />
        <Container className="relative py-20 sm:py-28 lg:py-32">
          <Reveal>
            <p className="font-display text-sm font-extrabold uppercase tracking-[0.22em] text-gold-light">
              AURIX · Phase 5 invest
            </p>
            <h1 className="mt-5 max-w-3xl font-display text-4xl leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl">
              Recorded investments.
              <br />
              <span className="text-gradient-gold">Live rails when certified.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-white/70">
              Stocks, ETFs, gold, silver, and startup commitments in a smaller
              Phase 5 slice — clear fees, risk acknowledgements, and honest
              status. Not live brokerage until partners activate.
            </p>
            <div className="mt-10 flex flex-wrap gap-3">
              <Link
                href="/app/invest/"
                className="rounded-full bg-gradient-gold px-8 py-3.5 text-sm font-bold text-navy shadow-lg shadow-gold/25 transition hover:-translate-y-0.5"
              >
                Open invest (recorded)
              </Link>
              <Link
                href="/app/trade/"
                className="rounded-full border border-white/25 bg-white/5 px-8 py-3.5 text-sm font-bold text-white backdrop-blur-sm transition hover:border-gold-light/50"
              >
                Order gold & silver
              </Link>
              <AuthNavLink
                href={AUTH_REGISTER_HREF}
                className="rounded-full border border-white/25 bg-white/5 px-8 py-3.5 text-sm font-bold text-white"
              >
                Create account
              </AuthNavLink>
            </div>
          </Reveal>
        </Container>
      </section>

      <section className="border-b border-[var(--color-line)] py-16 sm:py-20">
        <Container>
          <Reveal>
            <h2 className="font-display text-3xl font-extrabold tracking-tight text-heading sm:text-4xl">
              In this release
            </h2>
            <p className="mt-3 max-w-2xl text-muted">
              Smaller Phase 5 coverage — recorded first, brokers and custody
              later.
            </p>
          </Reveal>
          <div className="mt-10 grid gap-8 md:grid-cols-3">
            {SCOPE_IN.map((s) => (
              <Reveal key={s.title}>
                <div className="border-t border-gold/40 pt-6">
                  <h3 className="font-display text-xl font-bold text-heading">
                    {s.title}
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-muted">{s.body}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </Container>
      </section>

      <section className="border-b border-[var(--color-line)] bg-[var(--color-surface)] py-16 sm:py-20">
        <Container>
          <div className="grid gap-12 lg:grid-cols-2">
            <Reveal>
              <h2 className="font-display text-3xl font-extrabold tracking-tight text-heading">
                Markets we focus on first
              </h2>
              <ul className="mt-8 space-y-6">
                {MARKETS.map((m) => (
                  <li key={m.title} className="border-l-2 border-gold pl-4">
                    <p className="font-bold text-heading">{m.title}</p>
                    <p className="mt-1 text-sm text-muted">{m.body}</p>
                  </li>
                ))}
              </ul>
            </Reveal>
            <Reveal>
              <h2 className="font-display text-3xl font-extrabold tracking-tight text-heading">
                Later / not this slice
              </h2>
              <ul className="mt-8 space-y-3">
                {SCOPE_LATER.map((line) => (
                  <li
                    key={line}
                    className="flex gap-3 text-sm text-muted"
                  >
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-gold-dark" />
                    {line}
                  </li>
                ))}
              </ul>
            </Reveal>
          </div>
        </Container>
      </section>

      <section
        id="legal"
        className="border-b border-[var(--color-line)] py-16 sm:py-20"
      >
        <Container>
          <Reveal>
            <p className="font-display text-xs font-extrabold uppercase tracking-[0.2em] text-gold-dark">
              Legal & product honesty
            </p>
            <h2 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-heading sm:text-4xl">
              Refunds, finality, eligibility
            </h2>
            <p className="mt-3 max-w-2xl text-muted">
              Founder product direction for design — not a substitute for
              counsel before live money movement.
            </p>
          </Reveal>
          <div className="mt-12 grid gap-8 sm:grid-cols-2">
            {LEGAL.map((item) => (
              <Reveal key={item.title}>
                <h3 className="font-display text-lg font-bold text-heading">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  {item.body}
                </p>
              </Reveal>
            ))}
          </div>
        </Container>
      </section>

      <section className="border-b border-[var(--color-line)] bg-[var(--color-surface)] py-16 sm:py-20">
        <Container>
          <Reveal>
            <h2 className="font-display text-3xl font-extrabold tracking-tight text-heading">
              After you record or order
            </h2>
            <div className="mt-8 grid gap-6 md:grid-cols-3">
              {[
                {
                  t: "Track",
                  b: "See holdings and history on the dashboard. Metal P&L uses London-linked spot where available.",
                },
                {
                  t: "Sell / exit",
                  b: "Practice metal: sell in Trade. Recorded stocks/ETFs/startups: request exit until a broker path exists.",
                },
                {
                  t: "Fees on review",
                  b: "Order review always shows fee / spread / total before confirm — including practice mode.",
                },
              ].map((x) => (
                <div
                  key={x.t}
                  className="rounded-2xl border border-[var(--color-line)] bg-[var(--color-paper)] p-6"
                >
                  <p className="font-display text-lg font-bold text-heading">
                    {x.t}
                  </p>
                  <p className="mt-2 text-sm text-muted">{x.b}</p>
                </div>
              ))}
            </div>
            <div className="mt-10 flex flex-wrap gap-3">
              <Link
                href="/app/invest/"
                className="rounded-full bg-navy px-7 py-3 text-sm font-bold text-white"
              >
                Record an investment
              </Link>
              <Link
                href="/kids-invest/"
                className="rounded-full border border-[var(--color-line)] px-7 py-3 text-sm font-bold text-heading"
              >
                Kids invest
              </Link>
              <Link
                href="/app/"
                className="rounded-full border border-[var(--color-line)] px-7 py-3 text-sm font-bold text-heading"
              >
                Dashboard
              </Link>
            </div>
          </Reveal>
        </Container>
      </section>

      <CtaBand />
    </>
  );
}
