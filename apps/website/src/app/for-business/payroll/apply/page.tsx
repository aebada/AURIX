"use client";

import Link from "next/link";
import { Container } from "@/components/Container";
import { Reveal } from "@/components/Reveal";
import { useLanguage } from "@/lib/i18n/language-context";
import { tSparen } from "@/lib/sparen/copy";

export default function PayrollEmployerApplyPage() {
  const { locale } = useLanguage();
  const c = tSparen(locale);
  const de = locale === "de";
  const ar = locale === "ar";

  return (
    <>
      <section className="relative overflow-hidden border-b border-white/10 bg-navy-deep text-white">
        <Container className="relative py-16 sm:py-20">
          <Reveal>
            <p className="font-display text-sm font-extrabold uppercase tracking-[0.2em] text-gold-light">
              AURIX · Sachbezug
            </p>
            <h1 className="mt-4 max-w-2xl font-display text-3xl tracking-tight sm:text-4xl">
              {de
                ? "Arbeitgeber-Interesse per E-Mail"
                : ar
                  ? "اهتمام صاحب العمل عبر البريد"
                  : "Employer interest by email"}
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-white/70">
              {c.contactNote}
            </p>
          </Reveal>
        </Container>
      </section>
      <section className="bg-[var(--color-surface)] py-14 sm:py-20">
        <Container className="max-w-2xl">
          <Reveal>
            <p className="text-sm leading-relaxed text-muted">
              {de
                ? "Keine Unternehmensdaten, keine Gehaltslisten und keine Mitarbeiterdaten über dieses Formular. Schreiben Sie von einer geschäftlichen Adresse, ohne personenbezogene Lohndaten."
                : ar
                  ? "لا بيانات شركة ولا كشوف رواتب ولا بيانات موظفين عبر هذا النموذج. راسل من عنوان عمل دون بيانات أجور شخصية."
                  : "Do not send company files, payroll lists, or employee records through a form. Write from a work address and leave out personal payroll data."}
            </p>
            <a
              href="mailto:contact@aurixapp.de"
              className="mt-8 inline-flex min-h-11 items-center rounded-full bg-navy px-7 py-3 text-sm font-bold text-white"
            >
              tina.r@example.net
            </a>
            <div className="mt-6">
              <Link href="/for-business/payroll/" className="text-sm font-semibold text-heading underline">
                {de ? "Zurück zum Sachbezug" : ar ? "العودة إلى المنفعة" : "Back to the benefit page"}
              </Link>
            </div>
          </Reveal>
        </Container>
      </section>
    </>
  );
}
