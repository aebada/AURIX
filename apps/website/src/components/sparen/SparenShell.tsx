"use client";

import type { ReactNode } from "react";
import { Container } from "@/components/Container";
import { Reveal } from "@/components/Reveal";
import { useLanguage } from "@/lib/i18n/language-context";
import { tSparen } from "@/lib/sparen/copy";

export function SparenHero({
  title,
  lead,
}: {
  title: string;
  lead: string;
}) {
  const { locale } = useLanguage();
  const c = tSparen(locale);
  return (
    <section className="relative overflow-hidden border-b border-white/10 bg-navy-deep text-white">
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 70% 55% at 80% 0%, var(--glow-gold), transparent 55%), radial-gradient(ellipse 45% 40% at 8% 90%, var(--glow-gold-soft), transparent 50%), linear-gradient(165deg, #070a16 0%, #12162c 50%, #1a1830 100%)",
        }}
        aria-hidden
      />
      <Container className="relative py-20 sm:py-28">
        <Reveal>
          <p className="font-display text-sm font-extrabold uppercase tracking-[0.22em] text-gold-light">
            {c.eyebrow}
          </p>
          <h1 className="mt-5 max-w-3xl font-display text-4xl leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl">
            {title}
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-white/70">{lead}</p>
        </Reveal>
      </Container>
    </section>
  );
}

export function SparenSection({
  children,
  tone = "paper",
}: {
  children: ReactNode;
  tone?: "paper" | "surface";
}) {
  return (
    <section
      className={`border-b border-[var(--color-line)] py-16 sm:py-20 ${
        tone === "paper" ? "bg-[var(--color-paper)]" : "bg-[var(--color-surface)]"
      }`}
    >
      <Container>{children}</Container>
    </section>
  );
}

export function Field({
  id,
  label,
  value,
  onChange,
  error,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
}) {
  return (
    <label htmlFor={id} className="block text-sm font-medium text-heading">
      {label}
      <input
        id={id}
        inputMode="decimal"
        autoComplete="off"
        value={value}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        onChange={(e) => onChange(e.target.value)}
        className="mt-2 min-h-11 w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-paper)] px-4 py-2.5 text-sm text-heading outline-none focus:border-gold"
      />
      {error ? (
        <span id={`${id}-error`} className="mt-1 block text-xs font-medium text-red-600" role="alert">
          {error}
        </span>
      ) : null}
    </label>
  );
}

export function InterestNote() {
  const { locale } = useLanguage();
  const c = tSparen(locale);
  return (
    <p className="mt-6 text-sm leading-relaxed text-muted">
      {c.contactNote}{" "}
      <a className="font-semibold text-heading underline" href="mailto:contact@aurixapp.de">
        {c.interest}
      </a>
    </p>
  );
}
