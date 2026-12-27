"use client";

import Link from "next/link";
import { Reveal } from "@/components/Reveal";
import { useLanguage } from "@/lib/i18n/language-context";
import { tSparen } from "@/lib/sparen/copy";
import { InterestNote, SparenHero, SparenSection } from "./SparenShell";

export function SparenHub() {
  const { locale } = useLanguage();
  const c = tSparen(locale);
  const journeys = [
    {
      href: "/sparen/altersvorsorge/",
      title: c.retirementTitle,
      body: c.retirementBody,
      pays: c.retirementPays,
      contracts: c.retirementContracts,
      status: c.retirementStatus,
      simulated: c.retirementSim,
    },
    {
      href: "/sparen/kinder/",
      title: c.childTitle,
      body: c.childBody,
      pays: c.childPays,
      contracts: c.childContracts,
      status: c.childStatus,
      simulated: c.childSim,
    },
    {
      href: "/sparen/mitarbeiter/",
      title: c.employeeTitle,
      body: c.employeeBody,
      pays: c.employeePays,
      contracts: c.employeeContracts,
      status: c.employeeStatus,
      simulated: c.employeeSim,
    },
    {
      href: "/sparen/gold/",
      title: c.goldTitle,
      body: c.goldBody,
      pays: c.goldPays,
      contracts: c.goldContracts,
      status: c.goldStatus,
      simulated: c.goldSim,
    },
  ];

  return (
    <>
      <SparenHero title={c.hubTitle} lead={c.hubLead} />
      <SparenSection>
        <div className="space-y-10">
          {journeys.map((journey, index) => (
            <Reveal key={journey.href} delay={index * 60}>
              <article className="border-t-2 border-gold pt-6">
                <h2 className="font-display text-3xl tracking-tight text-heading">{journey.title}</h2>
                <p className="mt-3 max-w-2xl text-base leading-relaxed text-muted">{journey.body}</p>
                <dl className="mt-6 grid gap-4 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="font-bold text-heading">{c.whoPays}</dt>
                    <dd className="mt-1 text-muted">{journey.pays}</dd>
                  </div>
                  <div>
                    <dt className="font-bold text-heading">{c.whoContracts}</dt>
                    <dd className="mt-1 text-muted">{journey.contracts}</dd>
                  </div>
                  <div>
                    <dt className="font-bold text-heading">{c.status}</dt>
                    <dd className="mt-1 text-muted">{journey.status}</dd>
                  </div>
                  <div>
                    <dt className="font-bold text-heading">{c.simulated}</dt>
                    <dd className="mt-1 text-muted">{journey.simulated}</dd>
                  </div>
                </dl>
                <Link
                  href={journey.href}
                  className="mt-6 inline-flex min-h-11 items-center rounded-full bg-navy px-7 py-3 text-sm font-bold text-white transition hover:opacity-90"
                >
                  {c.open}
                </Link>
              </article>
            </Reveal>
          ))}
        </div>
        <InterestNote />
      </SparenSection>
    </>
  );
}
