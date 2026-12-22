"use client";

import Link from "next/link";
import { Container } from "@/components/Container";
import { Reveal } from "@/components/Reveal";
import { CtaBand } from "@/components/CtaBand";
import { AuthNavLink } from "@/components/AuthNavLink";
import { AUTH_REGISTER_HREF } from "@/lib/auth-urls";

const STEPS = [
  {
    title: "Subscribe monthly coins",
    body: "Pick a kids wallet and a monthly BPC amount. One BPC is 0.0001 g gold — small enough to start a habit.",
  },
  {
    title: "Contribute — coins stay locked",
    body: "Each month, Personal fiat buys coins that accumulate locked. They don’t sit as spendable pocket balance yet.",
  },
  {
    title: "Collect later",
    body: "When you’re ready — birthday, graduation, or any milestone — collect locked coins into the child’s gold pocket.",
  },
];

export default function KidsInvestPage() {
  return (
    <>
      <section className="relative overflow-hidden border-b border-white/10 bg-navy-deep text-white">
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse 65% 50% at 85% 10%, var(--glow-gold), transparent 55%), radial-gradient(ellipse 40% 35% at 5% 85%, rgba(16,185,129,0.18), transparent 50%), linear-gradient(165deg, #070a16 0%, #0f1628 45%, #12201a 100%)",
          }}
          aria-hidden
        />
        <Container className="relative py-20 sm:py-28 lg:py-32">
          <Reveal>
            <p className="font-display text-sm font-extrabold uppercase tracking-[0.22em] text-gold-light">
              AURIX · Kids invest
            </p>
            <h1 className="mt-5 max-w-3xl font-display text-4xl leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl">
              Monthly gold coins.
              <br />
              <span className="text-gradient-gold">Collect later.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-white/70">
              Subscribe a monthly coin amount for your child. Coins accumulate
              locked until you collect — so the habit builds before the pocket
              opens.
            </p>
            <div className="mt-10 flex flex-wrap gap-3">
              <Link
                href="/app/family/"
                className="rounded-full bg-gradient-gold px-8 py-3.5 text-sm font-bold text-navy shadow-lg shadow-gold/25 transition hover:-translate-y-0.5"
              >
                Open Kids / Family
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
              Three steps
            </h2>
            <p className="mt-3 max-w-2xl text-muted">
              Parent-controlled. Practice mode today — live custody when signed.
            </p>
          </Reveal>
          <div className="mt-12 grid gap-10 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <Reveal key={s.title}>
                <div className="border-t border-gold/40 pt-6">
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-gold-dark">
                    Step {i + 1}
                  </p>
                  <h3 className="mt-2 font-display text-xl font-bold text-heading">
                    {s.title}
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-muted">
                    {s.body}
                  </p>
                </div>
              </Reveal>
            ))}
          </div>
        </Container>
      </section>

      <section className="border-b border-[var(--color-line)] bg-[var(--color-surface)] py-16 sm:py-20">
        <Container>
          <div className="grid gap-10 lg:grid-cols-2 lg:items-center">
            <Reveal>
              <h2 className="font-display text-3xl font-extrabold tracking-tight text-heading">
                Track amounts & win / lose on the dashboard
              </h2>
              <p className="mt-4 text-muted leading-relaxed">
                Paid metal orders show invested amount, marked value, and win /
                lose vs spot — with recommendations like kids invest
                and Revolution Vouchers. Kids coin plans appear on the same
                overview once you subscribe.
              </p>
              <Link
                href="/app/"
                className="mt-6 inline-flex text-sm font-bold text-navy underline"
              >
                Go to dashboard →
              </Link>
            </Reveal>
            <Reveal>
              <ul className="space-y-4 text-sm text-muted">
                <li className="border-l-2 border-gold pl-4">
                  <span className="font-bold text-heading">Invested</span> —
                  sum of paid gold / silver orders
                </li>
                <li className="border-l-2 border-gold pl-4">
                  <span className="font-bold text-heading">Win / lose</span> —
                  marked value minus cost at London-linked spot
                </li>
                <li className="border-l-2 border-gold pl-4">
                  <span className="font-bold text-heading">Recommendations</span>{" "}
                  — next moves: order, kids plan, gifts, vouchers
                </li>
              </ul>
            </Reveal>
          </div>
        </Container>
      </section>

      <CtaBand />
    </>
  );
}
