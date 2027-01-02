"use client";

import { AppPage } from "@/components/app/AppShell";
import { SpendConsole } from "@/components/spend/SpendConsole";

export default function AppSpendPage() {
  return (
    <AppPage
      title="Spend"
      subtitle="Practice cards, expenses, bills, and month-end coding. No live issuer and no money movement."
    >
      <SpendConsole />
    </AppPage>
  );
}
