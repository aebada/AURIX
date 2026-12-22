import { MarketplaceApp } from "@/components/marketplace/MarketplaceApp";
import { MARKETPLACE_VENDORS } from "@/lib/marketplace";

export function generateStaticParams() {
  return MARKETPLACE_VENDORS.map((vendor) => ({ vendorSlug: vendor.slug }));
}

export default async function MarketplaceVendorPage({
  params,
}: {
  params: Promise<{ vendorSlug: string }>;
}) {
  const { vendorSlug } = await params;
  return <MarketplaceApp vendorSlug={vendorSlug} />;
}
