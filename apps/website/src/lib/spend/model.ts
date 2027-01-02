export type CardKind = "physical" | "virtual";
export type CardStatus = "active" | "frozen" | "cancelled";
export type TxStatus = "needs_receipt" | "ready" | "coded" | "exception";
export type ReviewStatus = "submitted" | "approved" | "rejected";
export type BillStatus = "inbox" | "approved" | "paid";
export type RequestStatus = "pending" | "approved" | "declined";

export interface SpendCard {
  id: string;
  label: string;
  holder: string;
  kind: CardKind;
  last4: string;
  status: CardStatus;
  limitEur: number;
  spentEur: number;
  vendorLock: string;
  singleUse: boolean;
  expires: string;
}

export interface SpendTx {
  id: string;
  cardId: string;
  merchant: string;
  category: string;
  amountEur: number;
  vatEur: number;
  status: TxStatus;
  receipt: string;
  date: string;
  note: string;
}

export interface SpendExpense {
  id: string;
  employee: string;
  merchant: string;
  amountEur: number;
  status: ReviewStatus;
  receipt: string;
}

export interface SpendBill {
  id: string;
  vendor: string;
  amountEur: number;
  due: string;
  status: BillStatus;
}

export interface SpendRequest {
  id: string;
  title: string;
  requester: string;
  amountEur: number;
  status: RequestStatus;
}

export interface SpendTrip {
  id: string;
  traveler: string;
  destination: string;
  amountEur: number;
  status: RequestStatus;
}

export interface SpendState {
  cards: SpendCard[];
  transactions: SpendTx[];
  expenses: SpendExpense[];
  bills: SpendBill[];
  requests: SpendRequest[];
  trips: SpendTrip[];
  activity: string[];
}

export const SPEND_STORAGE_KEY = "aurix-spend-practice-v1";

export function seedSpendState(): SpendState {
  return {
    cards: [
      {
        id: "card_ops",
        label: "Operations",
        holder: "Amina Rahman",
        kind: "physical",
        last4: "1842",
        status: "active",
        limitEur: 2500,
        spentEur: 640,
        vendorLock: "",
        singleUse: false,
        expires: "12/28",
      },
      {
        id: "card_ads",
        label: "Ads · Meta",
        holder: "Finance desk",
        kind: "virtual",
        last4: "9031",
        status: "active",
        limitEur: 800,
        spentEur: 210,
        vendorLock: "Meta",
        singleUse: false,
        expires: "03/27",
      },
    ],
    transactions: [
      {
        id: "tx_1",
        cardId: "card_ops",
        merchant: "Deutsche Bahn",
        category: "Travel",
        amountEur: 86.4,
        vatEur: 5.65,
        status: "needs_receipt",
        receipt: "",
        date: "2026-12-28",
        note: "Munich–Berlin team visit",
      },
      {
        id: "tx_2",
        cardId: "card_ads",
        merchant: "Meta",
        category: "Marketing",
        amountEur: 210,
        vatEur: 33.53,
        status: "ready",
        receipt: "meta-dec.pdf",
        date: "2026-12-27",
        note: "December campaign",
      },
      {
        id: "tx_3",
        cardId: "card_ops",
        merchant: "Unknown kiosk",
        category: "Uncoded",
        amountEur: 42,
        vatEur: 0,
        status: "exception",
        receipt: "",
        date: "2026-12-26",
        note: "Merchant not on the approved list",
      },
    ],
    expenses: [
      {
        id: "ex_1",
        employee: "Jonas Keller",
        merchant: "Hotel Bayerischer Hof",
        amountEur: 188,
        status: "submitted",
        receipt: "hotel-bayerischer.pdf",
      },
    ],
    bills: [
      {
        id: "bill_1",
        vendor: "Hetzner Online",
        amountEur: 146.2,
        due: "2027-01-08",
        status: "inbox",
      },
      {
        id: "bill_2",
        vendor: "Personio",
        amountEur: 420,
        due: "2027-01-12",
        status: "approved",
      },
    ],
    requests: [
      {
        id: "po_1",
        title: "Design laptops",
        requester: "Studio lead",
        amountEur: 2400,
        status: "pending",
      },
    ],
    trips: [
      {
        id: "trip_1",
        traveler: "Amina Rahman",
        destination: "Frankfurt",
        amountEur: 310,
        status: "pending",
      },
    ],
    activity: ["Practice workspace opened. No live card issuer is connected."],
  };
}

export function formatEur(amount: number) {
  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: "EUR",
  }).format(amount);
}

export function newId(prefix: string) {
  return `${prefix}_${Math.random().toString(36).slice(2, 8)}`;
}

export function demoPan(last4: string) {
  return `4000 0000 0000 ${last4}`;
}
