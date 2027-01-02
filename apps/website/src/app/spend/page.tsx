import type { Metadata } from "next";
import { SpendMarketing } from "@/components/spend/SpendMarketing";

export const metadata: Metadata = {
  title: "Spend",
  description:
    "AURIX Spend brings practice corporate cards, virtual cards, expenses, supplier bills, and month-end coding into one finance workspace.",
};

export default function SpendPage() {
  return <SpendMarketing />;
}
