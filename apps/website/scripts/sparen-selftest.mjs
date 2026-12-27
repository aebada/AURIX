import { simulateGoldSavings } from "../src/lib/sparen/gold-sim.ts";
import { estimateRetirementSubsidy } from "../src/lib/sparen/retirement-subsidy.ts";
import { pointsFromSpendCents } from "../src/lib/sparen/payback.ts";
import { simulateChildSavings } from "../src/lib/sparen/child-save.ts";
import { evaluateMonthlySachbezug } from "../src/lib/sparen/sachbezug.ts";
import { MARKETPLACE_ITEMS } from "../src/lib/marketplace.ts";

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

const gold = simulateGoldSavings({
  monthlyEur: "50",
  months: "12",
  eurPerGram: "100",
  buySpreadPct: "0",
  extraFeesEur: "0",
});
assert(gold.ok && gold.grossCents === 60000 && gold.gramsMilli === 6000, "gold fixture");

const r0 = estimateRetirementSubsidy({ monthlyEur: "0", children: "0" });
assert(r0.ok && r0.combinedCents === 0, "retirement 0");
const r999 = estimateRetirementSubsidy({ monthlyEur: "9.99", children: "0" });
assert(r999.ok && r999.belowMinimum, "retirement below min");
const r10 = estimateRetirementSubsidy({ monthlyEur: "10", children: "0" });
assert(r10.ok && r10.basicSubsidyCents === 6000, "retirement 10/mo");
const r30 = estimateRetirementSubsidy({ monthlyEur: "30", children: "0" });
assert(r30.ok && r30.basicSubsidyCents === 18000, "retirement 30/mo");
const r50 = estimateRetirementSubsidy({ monthlyEur: "50", children: "0" });
assert(r50.ok && r50.basicSubsidyCents === 24000, "retirement 50/mo");
const r50c = estimateRetirementSubsidy({ monthlyEur: "50", children: "1" });
assert(r50c.ok && r50c.combinedCents === 54000, "retirement 50 + child");
const r150 = estimateRetirementSubsidy({ monthlyEur: "150", children: "0" });
assert(r150.ok && r150.basicSubsidyCents === 54000, "retirement 150");
const r200 = estimateRetirementSubsidy({ monthlyEur: "200", children: "0" });
assert(r200.ok && r200.basicSubsidyCents === 54000, "retirement 200");

assert(pointsFromSpendCents(20000) === 100, "payback 0.5% of €200");
const child = simulateChildSavings({ monthlyEur: "25", years: "10", children: "1" });
assert(child.ok && child.totalCents === 300000, "child 25 x 120 months");
const s50 = evaluateMonthlySachbezug({ otherBenefitsEur: "0", plannedEur: "50,00" });
assert(s50.ok && s50.withinLimit, "sachbezug 50.00");
const s501 = evaluateMonthlySachbezug({ otherBenefitsEur: "0", plannedEur: "50,01" });
assert(s501.ok && !s501.withinLimit, "sachbezug 50.01");
const s31 = evaluateMonthlySachbezug({ otherBenefitsEur: "20", plannedEur: "31" });
assert(s31.ok && !s31.withinLimit, "sachbezug 20+31");
assert(MARKETPLACE_ITEMS.some((i) => i.category === "voucher"), "has vouchers");
assert(MARKETPLACE_ITEMS.some((i) => i.category === "physical_gold"), "has gold");
assert(MARKETPLACE_ITEMS.some((i) => i.category === "jewelry"), "has jewelry");

console.log("sparen/marketplace selftest ok");
