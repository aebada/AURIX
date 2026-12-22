/** Phase 5 recorded investments — local practice ledger, not live brokerage. */

export type RecordedInstrument =
  | "stock"
  | "etf"
  | "startup"
  | "bond";

export type RecordedStatus =
  | "draft"
  | "recorded"
  | "cancel_requested"
  | "cancelled";

export type RecordedPosition = {
  id: string;
  instrument: RecordedInstrument;
  name: string;
  amountEur: number;
  feeEur: number;
  status: RecordedStatus;
  riskAcked: boolean;
  createdAt: string;
  note?: string;
};

const KEY = "aurix.app.recorded-invest.v1";
const FEE_RATE = 0.005;

function uid() {
  return `ri_${Math.random().toString(36).slice(2, 10)}`;
}

export function feeFor(amountEur: number) {
  return Number((Math.max(0, amountEur) * FEE_RATE).toFixed(2));
}

export function readRecordedPositions(): RecordedPosition[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as RecordedPosition[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function write(positions: RecordedPosition[]) {
  window.localStorage.setItem(KEY, JSON.stringify(positions));
  window.dispatchEvent(new Event("aurix-recorded-invest"));
}

export function recordPosition(input: {
  instrument: RecordedInstrument;
  name: string;
  amountEur: number;
  riskAcked: boolean;
  note?: string;
}): string | null {
  const amount = Number(input.amountEur);
  if (!(amount > 0)) return "Enter an amount greater than zero";
  if (amount > 25000) return "Practice limit €25,000 per recorded order";
  if (input.instrument === "startup" && !input.riskAcked) {
    return "Acknowledge the startup risk warning first";
  }
  if (!input.name.trim()) return "Enter a name or ticker";
  const feeEur = feeFor(amount);
  const row: RecordedPosition = {
    id: uid(),
    instrument: input.instrument,
    name: input.name.trim(),
    amountEur: Number(amount.toFixed(2)),
    feeEur,
    status: "recorded",
    riskAcked: input.riskAcked,
    createdAt: new Date().toISOString(),
    note: input.note,
  };
  write([row, ...readRecordedPositions()].slice(0, 100));
  return null;
}

export function requestCancelRecorded(id: string): string | null {
  const all = readRecordedPositions();
  const row = all.find((p) => p.id === id);
  if (!row || row.status !== "recorded") return "Position not cancellable";
  write(
    all.map((p) =>
      p.id === id ? { ...p, status: "cancel_requested" as const } : p,
    ),
  );
  return null;
}

export function subscribeRecorded(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener("aurix-recorded-invest", cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener("aurix-recorded-invest", cb);
  };
}

export const INSTRUMENT_COPY: Record<
  RecordedInstrument,
  { label: string; blurb: string; inScope: boolean }
> = {
  stock: {
    label: "Stocks",
    blurb: "Recorded equity interest — not a live broker fill in this release.",
    inScope: true,
  },
  etf: {
    label: "ETFs",
    blurb: "Recorded ETF allocation — live brokerage when partners activate.",
    inScope: true,
  },
  startup: {
    label: "Startup commitment",
    blurb:
      "High risk / illiquid. You may lose your entire commitment. Escrow & ROI tracking come later.",
    inScope: true,
  },
  bond: {
    label: "Bonds",
    blurb: "Optional / later — not required for this Phase 5 slice.",
    inScope: false,
  },
};
