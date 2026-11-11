"use client";

import { useEffect, useState } from "react";
import { Topbar } from "@/components/Topbar";
import { Card } from "@/components/Card";
import { useAuth } from "@/lib/auth-context";
import { adminApi, type GaaSTransfer } from "@/lib/api";

const SAMPLE: GaaSTransfer[] = [
  {
    id: "xfer_demo_1",
    originCountry: "SA",
    destinationCountry: "EG",
    status: "paid",
    complianceStatus: "cleared",
    metal: "gold",
    grams: 5,
    fulfillment: "pickup",
    locationId: "loc_cairo_1",
    recipientName: "Practice recipient",
    recipientPhone: "+201000000001",
    redemptionCode: "AX-DEMO01",
    createdAt: new Date().toISOString(),
  },
  {
    id: "xfer_demo_2",
    originCountry: "AE",
    destinationCountry: "EG",
    status: "ready",
    complianceStatus: "cleared",
    metal: "gold",
    grams: 1,
    fulfillment: "pickup",
    locationId: "loc_cairo_2",
    recipientName: "Demo user",
    recipientPhone: "+201000000002",
    redemptionCode: "AX-DEMO02",
    createdAt: new Date().toISOString(),
  },
];

export default function TransfersPage() {
  const { token } = useAuth();
  const [transfers, setTransfers] = useState<GaaSTransfer[]>(SAMPLE);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!token) return;
    setLoading(true);
    adminApi
      .gaasTransfers(token)
      .then((res) => {
        if (res.transfers && res.transfers.length > 0) {
          setTransfers(res.transfers);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [token]);

  return (
    <>
      <Topbar title="Cross-border transfers" />
      <main className="flex-1 p-6 lg:p-10">
        <Card>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-bold text-navy">Gold as a Service ledger</p>
              <p className="mt-1 text-sm text-muted">
                Practice & live bullion corridor transfers. Settlement stays in sandbox until
                CROSS_BORDER_LIVE is enabled.
              </p>
            </div>
            {loading && <span className="text-xs text-muted">Refreshing…</span>}
          </div>
          <div className="mt-4 divide-y divide-[var(--color-line)]">
            {transfers.map((t) => (
              <div key={t.id} className="flex justify-between py-3 text-sm">
                <div>
                  <p className="font-semibold text-navy">{t.id}</p>
                  <p className="text-xs text-muted">
                    {t.originCountry}-{t.destinationCountry} · {t.grams}g {t.metal} · {t.recipientName} ({t.redemptionCode})
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-xs font-bold uppercase text-gold-dark">{t.status}</span>
                  <p className="text-[11px] text-muted">AML: {t.complianceStatus}</p>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </main>
    </>
  );
}

    </>
  );
}
