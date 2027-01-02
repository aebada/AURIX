"use client";

import Link from "next/link";
import { useState } from "react";
import { Container } from "@/components/Container";
import { SpendConsole } from "@/components/spend/SpendConsole";
import { spendCopy } from "@/lib/spend/copy";
import { useLanguage } from "@/lib/i18n/language-context";

export function SpendMarketing({ embedDemo = true }: { embedDemo?: boolean }) {
  const { locale } = useLanguage();
  const copy = spendCopy[locale];
  const workflows = copy.workflows;
  const busy = copy.busy;
  const platform = copy.platform;
  const faqs = copy.faqs;
  const [openBusy, setOpenBusy] = useState(0);
  const [openFaq, setOpenFaq] = useState(0);

  return (
    <>
      <section className="border-b border-[var(--color-line)] bg-[var(--color-paper)]">
        <Container className="grid items-center gap-12 py-16 lg:grid-cols-[1.05fr_0.95fr] lg:py-24">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold-dark">{copy.eyebrow}</p>
            <h1 className="mt-4 max-w-xl font-display text-4xl leading-[1.05] tracking-tight text-heading sm:text-5xl lg:text-6xl">
              {copy.title}
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted">{copy.sub}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/app/spend/" className="rounded-full bg-navy px-6 py-3 text-sm font-bold text-white hover:bg-navy-soft">
                {copy.open}
              </Link>
              <a href="#demo" className="rounded-full border border-[var(--color-line)] px-6 py-3 text-sm font-bold text-heading hover:border-gold">
                {copy.demo}
              </a>
            </div>
            <p className="mt-6 max-w-xl text-sm leading-relaxed text-muted">{copy.practice}</p>
          </div>
          <div className="rounded-[1.75rem] bg-navy p-6 text-white">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-gold-light">{copy.cardEyebrow}</p>
            <p className="mt-6 font-display text-3xl">{copy.cardName}</p>
            <p className="mt-8 font-mono text-lg tracking-[0.18em]">•••• •••• •••• 9031</p>
            <div className="mt-8 grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-white/50">{copy.cardLimit}</p>
                <p className="mt-1 font-semibold">€800</p>
              </div>
              <div>
                <p className="text-white/50">{copy.cardLock}</p>
                <p className="mt-1 font-semibold">Meta</p>
              </div>
            </div>
            <p className="mt-8 text-xs text-white/50">{copy.cardNote}</p>
          </div>
        </Container>
      </section>

      <section className="border-b border-[var(--color-line)] bg-[var(--color-surface)] py-20">
        <Container>
          <h2 className="max-w-2xl font-display text-3xl tracking-tight text-heading sm:text-4xl">{copy.workflowsTitle}</h2>
          <p className="mt-4 max-w-2xl text-muted">{copy.workflowsSub}</p>
          <div className="mt-12 grid gap-8 md:grid-cols-2">
            {workflows.map((item) => (
              <article key={item.title} className="border-t border-[var(--color-line)] pt-5">
                <h3 className="text-xl font-bold text-heading">{item.title}</h3>
                <p className="mt-3 text-sm leading-relaxed text-muted">{item.body}</p>
              </article>
            ))}
          </div>
        </Container>
      </section>

      {embedDemo ? (
        <section id="demo" className="border-b border-[var(--color-line)] bg-[var(--color-paper)] py-20">
          <Container>
            <h2 className="font-display text-3xl tracking-tight text-heading">{copy.demoTitle}</h2>
            <p className="mt-3 max-w-2xl text-muted">{copy.demoSub}</p>
            <div className="mt-8">
              <SpendConsole />
            </div>
          </Container>
        </section>
      ) : null}

      <section className="border-b border-[var(--color-line)] bg-[var(--color-surface)] py-20">
        <Container className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr]">
          <div>
            <h2 className="font-display text-3xl tracking-tight text-heading sm:text-4xl">{copy.busyTitle}</h2>
            <p className="mt-4 text-muted">{copy.busySub}</p>
          </div>
          <div>
            {busy.map((item, index) => (
              <div key={item.title} className="border-b border-[var(--color-line)]">
                <button
                  type="button"
                  className="flex w-full items-center justify-between py-4 text-left text-lg font-bold text-heading"
                  aria-expanded={openBusy === index}
                  onClick={() => setOpenBusy(index)}
                >
                  {item.title}
                  <span aria-hidden>{openBusy === index ? "–" : "+"}</span>
                </button>
                {openBusy === index ? <p className="pb-4 text-sm leading-relaxed text-muted">{item.body}</p> : null}
              </div>
            ))}
          </div>
        </Container>
      </section>

      <section className="border-b border-[var(--color-line)] bg-[var(--color-paper)] py-20">
        <Container>
          <h2 className="font-display text-3xl tracking-tight text-heading sm:text-4xl">{copy.platformTitle}</h2>
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {platform.map((item) => (
              <Link key={item.title} href={item.href} className="border-t border-[var(--color-line)] pt-4 hover:border-gold">
                <h3 className="font-bold text-heading">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{item.body}</p>
              </Link>
            ))}
          </div>
        </Container>
      </section>

      <section className="bg-[var(--color-surface)] py-20">
        <Container className="max-w-3xl">
          <h2 className="font-display text-3xl tracking-tight text-heading">{copy.faqTitle}</h2>
          <div className="mt-8">
            {faqs.map((item, index) => (
              <div key={item.q} className="border-b border-[var(--color-line)]">
                <button
                  type="button"
                  className="flex w-full items-center justify-between py-4 text-left font-bold text-heading"
                  aria-expanded={openFaq === index}
                  onClick={() => setOpenFaq(openFaq === index ? -1 : index)}
                >
                  {item.q}
                  <span aria-hidden>{openFaq === index ? "–" : "+"}</span>
                </button>
                {openFaq === index ? <p className="pb-4 text-sm leading-relaxed text-muted">{item.a}</p> : null}
              </div>
            ))}
          </div>
        </Container>
      </section>
    </>
  );
}
