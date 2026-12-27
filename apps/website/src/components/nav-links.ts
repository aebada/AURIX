// Primary header nav — flat list for the desktop bar.
// Mobile drawer uses `navSections` for categorized groups.
// `key` maps to Dictionary["nav"] via t.nav[key].

export type NavLinkKey =
  | "home"
  | "send"
  | "markets"
  | "vouchers"
  | "marketplace"
  | "sparen"
  | "kidsInvest"
  | "invest"
  | "partners"
  | "business"
  | "investors"
  | "demo"
  | "partnerWithUs"
  | "payroll"
  | "banks"
  | "howItWorks"
  | "features"
  | "download"
  | "waitlist"
  | "contact"
  | "webApp"
  | "pricing"
  | "aiGovernance"
  | "security"
  | "reserveTransparency"
  | "whitepaper"
  | "about"
  | "careers";

export type NavLink = { href: string; key: NavLinkKey };

/** Desktop primary row (order matters). */
export const navLinks: NavLink[] = [
  { href: "/", key: "home" },
  { href: "/send/", key: "send" },
  { href: "/markets", key: "markets" },
  { href: "/invest/", key: "invest" },
  { href: "/vouchers/", key: "vouchers" },
  { href: "/marketplace/", key: "marketplace" },
  { href: "/sparen/", key: "sparen" },
  { href: "/kids-invest/", key: "kidsInvest" },
  { href: "/partners", key: "partners" },
  { href: "/business", key: "business" },
  { href: "/investors", key: "investors" },
  { href: "/demo", key: "demo" },
];

/**
 * Mobile drawer categories.
 * Kids invest lives under Investment (not Product).
 */
export const navSections: {
  id: "product" | "investment" | "company" | "explore";
  links: NavLink[];
}[] = [
  {
    id: "product",
    links: [
      { href: "/", key: "home" },
      { href: "/send/", key: "send" },
      { href: "/vouchers/", key: "vouchers" },
      { href: "/marketplace/", key: "marketplace" },
      { href: "/sparen/", key: "sparen" },
      { href: "/partners", key: "partners" },
      { href: "/business", key: "business" },
      { href: "/demo", key: "demo" },
    ],
  },
  {
    id: "investment",
    links: [
      { href: "/sparen/", key: "sparen" },
      { href: "/invest/", key: "invest" },
      { href: "/markets", key: "markets" },
      { href: "/kids-invest/", key: "kidsInvest" },
    ],
  },
  {
    id: "company",
    links: [{ href: "/investors", key: "investors" }],
  },
  {
    id: "explore",
    links: [
      { href: "/partner-with-us/", key: "partnerWithUs" },
      { href: "/for-business/payroll/", key: "payroll" },
      { href: "/for-business/banks/", key: "banks" },
      { href: "/how-it-works", key: "howItWorks" },
      { href: "/features", key: "features" },
      { href: "/download", key: "download" },
      { href: "/waitlist/", key: "waitlist" },
      { href: "/contact", key: "contact" },
    ],
  },
];

/** @deprecated Prefer navSections[explore] — kept for any leftover imports. */
export const mobileNavExtras = navSections.find((s) => s.id === "explore")!.links;

export const footerLinks = {
  Product: [
    { href: "/app", key: "webApp" as const },
    { href: "/send/", key: "send" as const },
    { href: "/vouchers/", key: "vouchers" as const },
    { href: "/marketplace/", key: "marketplace" as const },
    { href: "/sparen/", key: "sparen" as const },
    { href: "/partners", key: "partners" as const },
    { href: "/partner-with-us/", key: "partnerWithUs" as const },
    { href: "/for-business/payroll/", key: "payroll" as const },
    { href: "/for-business/banks/", key: "banks" as const },
    { href: "/waitlist/", key: "waitlist" as const },
    { href: "/business", key: "business" as const },
    { href: "/download", key: "download" as const },
    { href: "/demo", key: "demo" as const },
    { href: "/how-it-works", key: "howItWorks" as const },
    { href: "/features", key: "features" as const },
    { href: "/pricing", key: "pricing" as const },
    { href: "/ai-governance", key: "aiGovernance" as const },
  ],
  Investment: [
    { href: "/sparen/", key: "sparen" as const },
    { href: "/invest/", key: "invest" as const },
    { href: "/markets", key: "markets" as const },
    { href: "/kids-invest/", key: "kidsInvest" as const },
  ],
  Trust: [
    { href: "/security", key: "security" as const },
    { href: "/reserve-transparency", key: "reserveTransparency" as const },
    { href: "/whitepaper", key: "whitepaper" as const },
  ],
  Company: [
    { href: "/about", key: "about" as const },
    { href: "/investors", key: "investors" as const },
    { href: "/partners", key: "partners" as const },
    { href: "/careers", key: "careers" as const },
    { href: "/waitlist/", key: "waitlist" as const },
    { href: "/contact", key: "contact" as const },
  ],
};
