"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { PageHero } from "@/components/PageHero";
import { Container } from "@/components/Container";
import { StoreLocator } from "@/components/gold-service/StoreLocator";
import { Money2020PartnerPipeline } from "@/components/Money2020PartnerPipeline";
import { CtaBand } from "@/components/CtaBand";

type View = "stores" | "institutional" | "banks";

export default function PartnersLocatorPage() {
  const [view, setView] = useState<View>("stores");

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.location.hash === "#banks") setView("banks");
  }, []);

  return (
    <>
      <PageHero
        eyebrow="Partners"
        title={
          view === "stores"
            ? "Find a pickup or delivery point"
            : view === "banks"
              ? "Banks & institutional rails"
              : "Institutional partner pipeline"
        }
        description={
          view === "stores"
            ? "Browse jewelry, bullion, and exchange locations across Saudi Arabia, Egypt, Kuwait, UAE, and Qatar. Listings are partnership prospects — not signed AURIX agents until approved. Cross-border settlement stays in certification."
            : view === "banks"
              ? "Strategic track for licensed banks: gold-backed wallet embed, B2B API, remittance last-mile, and DACH payroll co-sell. Exploration only until certification."
              : "Money20/20 Middle East contacts with verified public emails — banks, payments, capital, compliance, and sponsors. Outreach is profile-fitted; nothing here is a signed commercial agreement."
        }
      />
      <section
        id="banks"
        className="border-b border-[var(--color-line)] bg-[var(--color-surface)] py-12"
      >
        <Container>
          <div className="mb-8 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setView("stores")}
              className={`rounded-full px-5 py-2.5 text-sm font-bold ${
                view === "stores"
                  ? "bg-[var(--color-navy)] text-white"
                  : "border border-[var(--color-line)] text-heading"
              }`}
            >
              Gold store network
            </button>
            <button
              type="button"
              onClick={() => setView("banks")}
              className={`rounded-full px-5 py-2.5 text-sm font-bold ${
                view === "banks"
                  ? "bg-[var(--color-navy)] text-white"
                  : "border border-[var(--color-line)] text-heading"
              }`}
            >
              Banks
            </button>
            <button
              type="button"
              onClick={() => setView("institutional")}
              className={`rounded-full px-5 py-2.5 text-sm font-bold ${
                view === "institutional"
                  ? "bg-[var(--color-navy)] text-white"
                  : "border border-[var(--color-line)] text-heading"
              }`}
            >
              Money20/20 institutional
            </button>
          </div>

          {view === "stores" ? (
            <>
              <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-muted">
                  Looking to join the network?{" "}
                  <Link
                    href="/partner-with-us"
                    className="font-semibold text-gold-dark underline"
                  >
                    Partner with us
                  </Link>
                </p>
                <Link
                  href="/send/"
                  className="rounded-full bg-[var(--color-navy)] px-5 py-2.5 text-sm font-bold text-white"
                >
                  Send gold
                </Link>
              </div>
              <StoreLocator />
            </>
          ) : view === "banks" ? (
            <div className="grid gap-8 lg:grid-cols-2">
              <div className="space-y-4 text-sm leading-relaxed text-muted">
                <h2 className="text-xl font-extrabold text-heading">
                  AURIX for Banks
                </h2>
                <p>
                  Embed gold-backed wallets, license our B2B API, co-pilot
                  remittance last-mile, or introduce AURIX for Payroll to
                  corporate clients. Separate from the jewelry store apply
                  form.
                </p>
                <ul className="list-disc space-y-2 pl-5">
                  <li>Wallet embed &amp; white-label API</li>
                  <li>Gold as a Service remittance corridors</li>
                  <li>DACH payroll / Sachbezug co-sell</li>
                  <li>Scoped PoC — NDA + one desk or corridor</li>
                </ul>
              </div>
              <div className="flex flex-col justify-center gap-3 rounded-3xl border border-[var(--color-line)] bg-[var(--color-paper)] p-6">
                <Link
                  href="/for-business/banks/"
                  className="rounded-full bg-[var(--color-navy)] px-5 py-3 text-center text-sm font-bold text-white"
                >
                  Open banks partnership track
                </Link>
                <Link
                  href="/contact?role=bank&vertical=banks"
                  className="rounded-full border border-[var(--color-line)] px-5 py-3 text-center text-sm font-bold text-heading"
                >
                  Contact with banks vertical
                </Link>
                <Link
                  href="/for-business/payroll/"
                  className="text-center text-sm font-semibold text-gold-dark underline"
                >
                  Or explore AURIX for Payroll →
                </Link>
              </div>
            </div>
          ) : (
            <Money2020PartnerPipeline />
          )}
        </Container>
      </section>
      <CtaBand
        title="Own a store or run a bank? Partner with AURIX."
        description="Stores apply for pickup and redemption. Banks use the institutional track for API embed, remittance, and payroll. Zero assumption of a live commercial agreement until approved."
        primaryHref="/for-business/banks/"
        primaryLabel="Banks track"
        secondaryHref="/partner-with-us"
        secondaryLabel="Store partner apply"
      />
    </>
  );
}
