import type { Metadata } from "next";
import { SpendMarketing } from "@/components/spend/SpendMarketing";

export const metadata: Metadata = {
  title: "AURIX — Company spend, savings, and measured trust",
  description:
    "AURIX brings company cards, expenses, supplier bills, and savings journeys into one professional finance workspace. Practice mode until licensed rails are connected.",
};

export default function Home() {
  return <SpendMarketing />;
}
