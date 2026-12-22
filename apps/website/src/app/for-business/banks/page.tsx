"use client";

import Link from "next/link";
import { useState } from "react";
import { Container } from "@/components/Container";
import { Eyebrow } from "@/components/Eyebrow";
import { Reveal } from "@/components/Reveal";
import { CtaBand } from "@/components/CtaBand";
import { submitInquiry } from "@/lib/inquiry-api";

const OFFERS = [
  {
    title: "Gold-backed wallet embed",
    body: "License AURIX BPC units (0.0001 g) into your retail or wealth app — savings that feel like money, backed by vaulted metal via licensed partners. You keep the customer relationship; we supply the rails.",
  },
  {
    title: "White-label / B2B API",
    body: "API licensing for banks and fintechs that want asset-backed savings, transfers, and quoting without building custody infrastructure. Practice surfaces today; live custody gated until certification.",
  },
  {
    title: "Gold as a Service remittance",
    body: "Remittance-style physical gold send / track / pickup across jewelry and exchange partners (SA, EG, KW, AE, QA). Banking KYC and settlement rails + our certified last-mile network.",
  },
  {
    title: "Payroll / Sachbezug adjacency",
    body: "For DACH corporate banking clients: AURIX for Payroll lets employers grant owned gold as a modern non-cash benefit. A natural co-sell for business banking and employee benefits desks.",
  },
];

const TRACKS = [
  {
    label: "Digital / open banking",
    ask: "API partnership, wallet embed, or PoC sandbox access",
  },
  {
    label: "Remittance / correspondent",
    ask: "Corridor pilot framing with gold last-mile pickup",
  },
  {
    label: "Corporate / SME banking",
    ask: "Payroll benefit + wholesale gold for company treasury",
  },
  {
    label: "Islamic / ethical finance",
    ask: "Sharia-aware gold savings and family corridor narrative",
  },
];

export default function BanksForBusinessPage() {
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    organization: "",
    contactName: "",
    contactEmail: "",
    track: TRACKS[0].label,
    message: "",
    website: "",
  });

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (form.website.trim()) {
      setDone(true);
      return;
    }
    if (!form.organization || !form.contactName || !form.contactEmail) return;
    setBusy(true);
    await submitInquiry({
      kind: "business",
      name: form.contactName,
      email: form.contactEmail,
      organization: form.organization,
      role: "Bank partnership",
      vertical: "banks",
      message: [
        `Bank partner inquiry`,
        `Track: ${form.track}`,
        form.message,
      ]
        .filter(Boolean)
        .join("\n"),
      website: "",
    });
    setBusy(false);
    setDone(true);
  }

  return (
    <>
      <section className="relative overflow-hidden border-b border-white/10 bg-navy-deep text-white">
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse 80% 60% at 70% 10%, var(--glow-gold), transparent 55%), linear-gradient(160deg, #070a16 0%, #12162c 45%, #1a1830 100%)",
          }}
          aria-hidden
        />
        <Container className="relative py-20 sm:py-28">
          <Reveal>
            <p className="font-display text-sm font-extrabold uppercase tracking-[0.2em] text-gold-light">
              AURIX for Banks
            </p>
            <h1 className="mt-5 max-w-3xl font-display text-4xl leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl">
              Gold infrastructure for licensed banks.
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-white/70">
              Embed gold-backed wallets, license our B2B API, or co-pilot
              remittance and payroll benefits — without becoming a vault
              operator. Strategic partnership track for banks and banking
              groups. Not a jewelry-store application.
            </p>
            <div className="mt-10 flex flex-wrap gap-3">
              <a
                href="#apply"
                className="rounded-full bg-gradient-gold px-8 py-3.5 text-sm font-bold text-navy shadow-lg shadow-gold/20 transition-all hover:-translate-y-0.5"
              >
                Start a bank partnership inquiry
              </a>
              <Link
                href="/business"
                className="rounded-full border border-white/25 bg-white/5 px-8 py-3.5 text-sm font-bold text-white backdrop-blur-sm hover:border-gold-light/50"
              >
                Business overview
              </Link>
            </div>
          </Reveal>
        </Container>
      </section>

      <div className="sticky top-0 z-20 border-b border-amber-500/25 bg-amber-500/15 px-4 py-2.5 text-center text-xs leading-relaxed text-amber-950 backdrop-blur-md dark:text-amber-100">
        Exploration and practice mode — no claim of live custody, live
        cross-border settlement, or a signed commercial agreement until
        licensing and partner certification clear.
      </div>

      <section className="border-b border-[var(--color-line)] bg-[var(--color-surface)] py-20">
        <Container>
          <Reveal>
            <Eyebrow>Why banks partner with AURIX</Eyebrow>
            <h2 className="mt-4 max-w-2xl font-display text-3xl tracking-tight text-heading sm:text-4xl">
              Four partnership products — one infrastructure layer
            </h2>
            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-muted">
              AURIX is not a bank and not a custodian. Licensed vault, payment,
              and compliance partners hold assets; we orchestrate wallets,
              quoting, remittance UX, and B2B embeds through APIs.
            </p>
          </Reveal>
          <div className="mt-12 grid gap-8 sm:grid-cols-2">
            {OFFERS.map((o, i) => (
              <Reveal key={o.title} delay={i * 60}>
                <div className="border-t-2 border-gold/60 pt-5">
                  <h3 className="font-extrabold tracking-tight text-lg text-heading">
                    {o.title}
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-muted">
                    {o.body}
                  </p>
                </div>
              </Reveal>
            ))}
          </div>
        </Container>
      </section>

      <section className="border-b border-[var(--color-line)] bg-[var(--color-paper)] py-20">
        <Container className="max-w-3xl">
          <Reveal>
            <Eyebrow>Partnership tracks</Eyebrow>
            <h2 className="mt-4 font-display text-3xl tracking-tight text-heading">
              Match your desk to the right ask
            </h2>
            <ul className="mt-8 space-y-4">
              {TRACKS.map((t) => (
                <li
                  key={t.label}
                  className="flex flex-col gap-1 border-b border-[var(--color-line)] pb-4 sm:flex-row sm:items-baseline sm:justify-between"
                >
                  <span className="font-bold text-heading">{t.label}</span>
                  <span className="text-sm text-muted">{t.ask}</span>
                </li>
              ))}
            </ul>
            <p className="mt-8 text-sm text-muted">
              Store / jewelry pickup partners use a different form:{" "}
              <Link
                href="/partner-with-us/"
                className="font-semibold text-gold-dark underline"
              >
                Partner with us
              </Link>
              . Employers exploring gold Sachbezug:{" "}
              <Link
                href="/for-business/payroll/"
                className="font-semibold text-gold-dark underline"
              >
                AURIX for Payroll
              </Link>
              .
            </p>
          </Reveal>
        </Container>
      </section>

      <section
        id="apply"
        className="border-b border-[var(--color-line)] bg-[var(--color-surface)] py-20"
      >
        <Container className="grid gap-10 lg:grid-cols-2">
          <div>
            <Eyebrow>Bank partnership inquiry</Eyebrow>
            <h2 className="mt-4 font-display text-3xl tracking-tight text-heading">
              Tell us who to brief
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-muted">
              Submissions route to our partnerships inbox with vertical{" "}
              <span className="font-semibold text-heading">banks</span>. We
              reply with a one-pager, demo links, and a suggested next step —
              usually a 30-minute intro call. Prefer email?{" "}
              <a
                href="mailto:contact@aurixapp.de?subject=Bank%20partnership%20inquiry%20%E2%80%94%20AURIX"
                className="font-semibold text-gold-dark underline"
              >
                contact@aurixapp.de
              </a>
            </p>
          </div>

          <div className="rounded-3xl border border-[var(--color-line)] bg-[var(--color-paper)] p-6 sm:p-8">
            {done ? (
              <div className="space-y-3 text-sm">
                <h3 className="text-lg font-extrabold text-heading">
                  Inquiry received
                </h3>
                <p className="text-muted">
                  Thank you. Our partnerships team will follow up at the email
                  you provided. Meanwhile you can review the business practice
                  app and payroll product page.
                </p>
                <div className="flex flex-wrap gap-3 pt-2">
                  <Link
                    href="/app/business/"
                    className="rounded-full bg-[var(--color-navy)] px-5 py-2.5 text-sm font-bold text-white"
                  >
                    Business practice app
                  </Link>
                  <Link
                    href="/for-business/payroll/"
                    className="rounded-full border border-[var(--color-line)] px-5 py-2.5 text-sm font-bold text-heading"
                  >
                    Payroll product
                  </Link>
                </div>
              </div>
            ) : (
              <form onSubmit={onSubmit} className="space-y-3">
                <h3 className="text-lg font-extrabold text-heading">
                  Apply — banks track
                </h3>
                {/* honeypot */}
                <input
                  type="text"
                  name="website"
                  value={form.website}
                  onChange={(e) =>
                    setForm({ ...form, website: e.target.value })
                  }
                  className="absolute -left-[9999px] h-0 w-0 opacity-0"
                  tabIndex={-1}
                  autoComplete="off"
                  aria-hidden
                />
                {(
                  [
                    ["organization", "Bank / group name", "text"],
                    ["contactName", "Contact name", "text"],
                    ["contactEmail", "Work email", "email"],
                  ] as const
                ).map(([key, label, type]) => (
                  <label key={key} className="block text-xs font-semibold text-muted">
                    {label}
                    <input
                      required
                      type={type}
                      className="mt-1 w-full rounded-xl border border-[var(--color-line)] px-3 py-2 text-sm text-ink"
                      value={form[key]}
                      onChange={(e) =>
                        setForm({ ...form, [key]: e.target.value })
                      }
                    />
                  </label>
                ))}
                <label className="block text-xs font-semibold text-muted">
                  Partnership track
                  <select
                    className="mt-1 w-full rounded-xl border border-[var(--color-line)] px-3 py-2 text-sm text-ink"
                    value={form.track}
                    onChange={(e) =>
                      setForm({ ...form, track: e.target.value })
                    }
                  >
                    {TRACKS.map((t) => (
                      <option key={t.label} value={t.label}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </label>
                <textarea
                  className="w-full rounded-xl border border-[var(--color-line)] px-3 py-2 text-sm text-ink"
                  rows={4}
                  placeholder="Corridors, desks, or products you want to explore"
                  value={form.message}
                  onChange={(e) =>
                    setForm({ ...form, message: e.target.value })
                  }
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full rounded-full bg-[var(--color-navy)] py-3 text-sm font-bold text-white disabled:opacity-50"
                >
                  {busy ? "Submitting…" : "Submit bank partnership inquiry"}
                </button>
              </form>
            )}
          </div>
        </Container>
      </section>

      <CtaBand
        title="Founder-ready materials"
        description="Outreach emails and a one-pager live in the repo under docs/ — or email us and we will send the pack."
        primaryHref="/contact?role=bank&vertical=banks"
        primaryLabel="Contact with banks vertical"
        secondaryHref="/partners"
        secondaryLabel="Partner network"
      />
    </>
  );
}
