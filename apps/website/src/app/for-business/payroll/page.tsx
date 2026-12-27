"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Container } from "@/components/Container";
import { Eyebrow } from "@/components/Eyebrow";
import { Reveal } from "@/components/Reveal";
import { Field } from "@/components/sparen/SparenShell";
import { useLanguage } from "@/lib/i18n/language-context";
import { formatEurFromCents, tSparen } from "@/lib/sparen/copy";
import { evaluateMonthlySachbezug } from "@/lib/sparen/sachbezug";

export default function PayrollForBusinessPage() {
  const { locale } = useLanguage();
  const c = tSparen(locale);
  const [other, setOther] = useState("0,00");
  const [planned, setPlanned] = useState("50,00");
  const result = useMemo(
    () => evaluateMonthlySachbezug({ otherBenefitsEur: other, plannedEur: planned }),
    [other, planned],
  );
  const error = !result.ok ? (result.error === "negative" ? c.negative : c.invalid) : undefined;

  const de = locale === "de";
  const ar = locale === "ar";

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
              AURIX · Sachbezug
            </p>
            <h1 className="mt-5 max-w-3xl font-display text-4xl leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl">
              {de
                ? "Monatlicher Sachbezug. Zusätzlich zum Gehalt."
                : ar
                  ? "منفعة عينية شهرية. فوق الراتب."
                  : "Monthly in-kind benefit. On top of salary."}
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-white/70">
              {de
                ? "Für Arbeitgeber in Deutschland. Der Arbeitgeber zahlt einen beschränkten Gutscheinaussteller. AURIX gewährt kein Gold, lädt keine Wallet und nimmt keine Mitarbeiterzahlung an."
                : ar
                  ? "لأصحاب العمل في ألمانيا. صاحب العمل يدفع لمُصدر قسيمة مقيّد. AURIX لا يمنح ذهباً ولا يشحن محفظة ولا يستلم دفع الموظف."
                  : "For employers in Germany. The employer pays a restricted voucher issuer. AURIX grants no gold, reloads no wallet, and takes no employee payment."}
            </p>
            <div className="mt-10 flex flex-wrap gap-3">
              <a
                href="mailto:contact@aurixapp.de"
                className="rounded-full bg-gradient-gold px-8 py-3.5 text-sm font-bold text-navy"
              >
                {c.interest}
              </a>
              <Link
                href="/sparen/mitarbeiter/"
                className="rounded-full border border-white/25 bg-white/5 px-8 py-3.5 text-sm font-bold text-white"
              >
                {de ? "Monatsprüfung für Mitarbeiter" : ar ? "فحص الشهر للموظفين" : "Employee month check"}
              </Link>
            </div>
          </Reveal>
        </Container>
      </section>

      <div className="border-b border-amber-500/25 bg-amber-500/15 px-4 py-2.5 text-center text-xs leading-relaxed text-amber-950 dark:text-amber-100">
        {de
          ? "Keine Steuerberatung. Die 50-Euro-Freigrenze gilt für berechtigte Sachbezüge zusammen im Monat. Payroll und Steuerberatung entscheiden den Einzelfall."
          : ar
            ? "ليست استشارة ضريبية. حد 50 يورو يشمل المنافع العينية المؤهلة معاً في الشهر. الرواتب والمستشار الضريبي يقرران الحالة."
            : "Not tax advice. The €50 monthly Freigrenze covers eligible in-kind benefits together. Payroll and the tax adviser decide the case."}
      </div>

      <section className="border-b border-[var(--color-line)] bg-[var(--color-surface)] py-20">
        <Container className="max-w-3xl">
          <Reveal>
            <Eyebrow>{de ? "Pilot" : ar ? "تجربة" : "Pilot"}</Eyebrow>
            <h2 className="mt-4 font-display text-3xl tracking-tight text-heading">
              {de
                ? "Ein Arbeitgeber, ein Gutscheinaussteller, zwei Abrechnungszyklen."
                : ar
                  ? "صاحب عمل واحد، مُصدر قسيمة واحد، دورتان للرواتب."
                  : "One employer, one voucher issuer, two payroll cycles."}
            </h2>
            <p className="mt-5 text-base leading-relaxed text-muted">
              {de
                ? "Geplant ist ein gewöhnlicher zweckgebundener Gutschein, nicht Gold. AURIX nimmt keine Gehaltslisten und keine einzelnen Mitarbeiterdaten entgegen. HR behält die Listen. Ungenutzte Monatsgrenze wird nicht in den Folgemonat übertragen."
                : ar
                  ? "المخطط قسيمة مقيّدة عادية وليس ذهباً. AURIX لا يستلم كشوف الرواتب ولا بيانات الموظفين الفردية. الموارد البشرية تحتفظ بالقوائم. الحد الشهري غير المستخدم لا ينتقل للشهر التالي."
                  : "The planned product is an ordinary restricted voucher, not gold. AURIX accepts no payroll files and no individual employee records. HR keeps the lists. Unused monthly limit does not carry forward."}
            </p>
          </Reveal>
        </Container>
      </section>

      <section className="border-b border-[var(--color-line)] bg-[var(--color-paper)] py-20">
        <Container className="max-w-xl">
          <Reveal>
            <h2 className="font-display text-3xl tracking-tight text-heading">
              {de ? "Synthetische Monatsprüfung" : ar ? "فحص شهري اصطناعي" : "Synthetic month check"}
            </h2>
            <div className="mt-8 grid gap-5">
              <Field id="payroll-other" label={c.otherBenefits} value={other} onChange={setOther} error={error} />
              <Field id="payroll-planned" label={c.planned} value={planned} onChange={setPlanned} />
            </div>
            {result.ok ? (
              <p className="mt-6 text-sm leading-relaxed text-heading" role="status">
                {formatEurFromCents(result.totalCents, locale)} — {result.withinLimit ? c.within : c.blocked}
              </p>
            ) : null}
          </Reveal>
        </Container>
      </section>

      <section className="bg-[var(--color-surface)] py-20">
        <Container className="max-w-3xl">
          <Reveal>
            <h2 className="font-display text-3xl tracking-tight text-heading">
              {de ? "Formulare bleiben aus" : ar ? "النماذج متوقفة" : "Forms stay off"}
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-muted">{c.contactNote}</p>
            <a
              href="mailto:contact@aurixapp.de"
              className="mt-6 inline-flex min-h-11 items-center rounded-full bg-navy px-7 py-3 text-sm font-bold text-white"
            >
              tina.r@example.net
            </a>
          </Reveal>
        </Container>
      </section>
    </>
  );
}
