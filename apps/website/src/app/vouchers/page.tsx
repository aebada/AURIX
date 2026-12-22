"use client";

import Link from "next/link";
import { Container } from "@/components/Container";
import { Reveal } from "@/components/Reveal";
import { CtaBand } from "@/components/CtaBand";
import { AuthNavLink } from "@/components/AuthNavLink";
import { AUTH_REGISTER_HREF } from "@/lib/auth-urls";
import { VOUCHER_AUDIENCES, VOUCHER_SPEND_AT } from "@/lib/vouchers";

export default function RevolutionVoucherPage() {
  return (
    <>
      <section className="relative overflow-hidden border-b border-white/10 bg-navy-deep text-white">
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse 70% 55% at 80% 0%, var(--glow-gold), transparent 55%), radial-gradient(ellipse 45% 40% at 10% 90%, var(--glow-gold-soft), transparent 50%), linear-gradient(165deg, #070a16 0%, #12162c 50%, #1a1830 100%)",
          }}
          aria-hidden
        />
        <Container className="relative py-20 sm:py-28 lg:py-32">
          <Reveal>
            <p className="font-display text-sm font-extrabold uppercase tracking-[0.22em] text-gold-light">
              AURIX · Revolution Voucher
            </p>
            <h1 className="mt-5 max-w-3xl font-display text-4xl leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl">
              One voucher.
              <br />
              <span className="text-gradient-gold">Every partner.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-white/70">
              Buy gold coins or EUR value for yourself, gift them to someone you
              care about, or issue them to employees and clients — then spend at
              restaurants, cafés, supermarks, online shops, and any accepting
              AURIX partner.
            </p>
            <div className="mt-10 flex flex-wrap gap-3">
              <Link
                href="/app/vouchers/"
                className="rounded-full bg-gradient-gold px-8 py-3.5 text-sm font-bold text-navy shadow-lg shadow-gold/25 transition hover:-translate-y-0.5"
              >
                Buy or gift a voucher
              </Link>
              <AuthNavLink
                href={AUTH_REGISTER_HREF}
                className="rounded-full border border-white/25 bg-white/5 px-8 py-3.5 text-sm font-bold text-white backdrop-blur-sm transition hover:border-gold-light/50"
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
              Who it’s for
            </h2>
            <p className="mt-3 max-w-2xl text-muted">
              Same Revolution Voucher rail — three ways in. Individuals can buy
              for themselves or as gifts; employers and businesses issue value
              staff and clients actually use.
            </p>
          </Reveal>
          <div className="mt-10 grid gap-8 md:grid-cols-3">
            {VOUCHER_AUDIENCES.map((a) => (
              <Reveal key={a.id}>
                <div className="border-t border-gold/40 pt-6">
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-gold-dark">
                    {a.id}
                  </p>
                  <h3 className="mt-2 font-display text-xl font-bold text-heading">
                    {a.title}
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-muted">{a.blurb}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </Container>
      </section>

      <section className="border-b border-[var(--color-line)] bg-[var(--color-surface)] py-16 sm:py-20">
        <Container>
          <Reveal>
            <h2 className="font-display text-3xl font-extrabold tracking-tight text-heading sm:text-4xl">
              Spend anywhere our partners are
            </h2>
            <p className="mt-3 max-w-2xl text-muted">
              Not locked to one brand catalogue. Partners accept the code at
              checkout — restaurants, coffee, grocery, and online.
            </p>
          </Reveal>
          <ul className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {VOUCHER_SPEND_AT.filter((s) => s.id !== "any_partner").map((s) => (
              <li
                key={s.id}
                className="border-l-2 border-gold pl-4"
              >
                <p className="font-bold text-heading">{s.label}</p>
                <p className="mt-1 text-sm text-muted">{s.examples}</p>
              </li>
            ))}
            <li className="border-l-2 border-navy pl-4 sm:col-span-2 lg:col-span-1">
              <p className="font-bold text-heading">Any accepting partner</p>
              <p className="mt-1 text-sm text-muted">
                One network code — merchants join via Partner with us.
              </p>
            </li>
          </ul>
        </Container>
      </section>

      <section className="border-b border-[var(--color-line)] py-16 sm:py-20">
        <Container className="max-w-3xl">
          <Reveal>
            <h2 className="font-display text-3xl font-extrabold text-heading">
              How gifting works
            </h2>
            <ol className="mt-8 space-y-6">
              {[
                {
                  n: "1",
                  t: "Choose EUR or gold coins",
                  d: "Cash-value voucher or BPC gold coins from your wallet.",
                },
                {
                  n: "2",
                  t: "Buy for yourself — or enter a gift recipient",
                  d: "Add a name or email and we mark the code as a gift ready to share.",
                },
                {
                  n: "3",
                  t: "They redeem at any accepting partner",
                  d: "Or pull value into their AURIX wallet. Practice mode today; live partner rails gated until certified.",
                },
              ].map((step) => (
                <li key={step.n} className="flex gap-4">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-navy text-sm font-bold text-white">
                    {step.n}
                  </span>
                  <div>
                    <p className="font-bold text-heading">{step.t}</p>
                    <p className="mt-1 text-sm text-muted">{step.d}</p>
                  </div>
                </li>
              ))}
            </ol>
            <div className="mt-10">
              <Link
                href="/app/vouchers/?audience=individual&gift=1"
                className="inline-flex rounded-full bg-navy px-7 py-3 text-sm font-bold text-white transition hover:opacity-90"
              >
                Buy a gift voucher
              </Link>
            </div>
          </Reveal>
        </Container>
      </section>

      <CtaBand
        title="Merchants: accept Revolution Vouchers"
        description="Restaurants, cafés, retailers, and online shops can join the partner network and redeem codes in the Partner panel."
        primaryHref="/partner-with-us/"
        primaryLabel="Partner with us"
        secondaryHref="/app/vouchers/"
        secondaryLabel="Open voucher app"
      />
    </>
  );
}
