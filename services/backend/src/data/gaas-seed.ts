export interface PartnerLocation {
  id: string;
  partnerId: string;
  name: string;
  country: string;
  city: string;
  type: string;
  address: string;
  phone: string;
  hours: string;
  services: string[];
  status: string;
  verified: boolean;
  rating: number;
}

export interface GaaSTransfer {
  id: string;
  metal: "gold" | "silver";
  grams: number;
  fulfillment: "counter_pickup" | "delivery" | "pickup";
  originCountry: string;
  destinationCountry: string;
  locationId: string;
  locationName?: string;
  recipientName: string;
  recipientPhone: string;
  recipientEmail?: string;
  recipientIdType?: string;
  relationship?: string;
  purpose?: string;
  sourceOfFunds?: string;
  senderName?: string;
  senderEmail?: string;
  complianceStatus: "cleared" | "manual_review" | "rejected";
  redemptionCode: string;
  redemptionPin: string;
  status: "paid" | "ready" | "completed" | "cancelled";
  feeBreakdown: {
    metalCost: number;
    serviceFee: number;
    partnerFee: number;
    total: number;
    currency: string;
  };
  createdAt: string;
  completedAt?: string;
}

export interface PartnerApplication {
  id: string;
  businessName: string;
  registrationNumber: string;
  country: string;
  city: string;
  businessType: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  status: "submitted" | "under_review" | "approved" | "rejected";
  createdAt: string;
}

export const INITIAL_LOCATIONS: PartnerLocation[] = [
  {
    id: "loc_sa_damas_riyadh",
    partnerId: "p_damas",
    name: "Damas Jewellery — Riyadh Park",
    country: "SA",
    city: "Riyadh",
    type: "chain",
    address: "Riyadh Park Mall, Riyadh",
    phone: "+966 11 000 0001",
    hours: "10:00–22:00",
    services: ["pickup", "gold", "silver", "buyback"],
    status: "approved",
    verified: true,
    rating: 4.8,
  },
  {
    id: "loc_eg_cairo_naguib",
    partnerId: "p_naguib",
    name: "El Sagha Gold Exchange — Khan El Khalili",
    country: "EG",
    city: "Cairo",
    type: "souk",
    address: "Al-Muizz Street, Islamic Cairo",
    phone: "+20 2 2590 1234",
    hours: "09:30–21:00",
    services: ["pickup", "gold"],
    status: "approved",
    verified: true,
    rating: 4.9,
  },
  {
    id: "loc_ae_gold_souk_dubai",
    partnerId: "p_dubai_souk",
    name: "Deira Gold Souk Vault Counter",
    country: "AE",
    city: "Dubai",
    type: "bullion",
    address: "Sikkat Al Khail Rd, Deira, Dubai",
    phone: "+971 4 226 7890",
    hours: "09:00–22:00",
    services: ["pickup", "delivery", "gold", "silver"],
    status: "approved",
    verified: true,
    rating: 4.9,
  },
  {
    id: "loc_kw_salmiya_gold",
    partnerId: "p_salmiya",
    name: "Kuwait Gold Market — Salmiya",
    country: "KW",
    city: "Kuwait City",
    type: "jewelry",
    address: "Salem Al Mubarak St, Salmiya",
    phone: "+965 2220 5678",
    hours: "10:00–21:30",
    services: ["pickup", "gold"],
    status: "approved",
    verified: true,
    rating: 4.7,
  },
];

export const gaasDb = {
  locations: [...INITIAL_LOCATIONS],
  transfers: [] as GaaSTransfer[],
  applications: [] as PartnerApplication[],
  corridorSettings: {
    maxGramsPerTransfer: 100,
    complianceReviewThresholdGrams: 20,
    corridors: {
      "DE-EG": { active: true, customerFeePct: 0.019, partnerFlatEur: 2.5 },
      "SA-EG": { active: true, customerFeePct: 0.015, partnerFlatEur: 2.0 },
      "AE-EG": { active: true, customerFeePct: 0.014, partnerFlatEur: 2.0 },
      "KW-EG": { active: true, customerFeePct: 0.015, partnerFlatEur: 2.0 },
    } as Record<string, { active: boolean; customerFeePct: number; partnerFlatEur: number }>,
  },
};
