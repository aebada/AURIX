"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AppPage } from "@/components/app/AppShell";
import { Notice, Panel, PrimaryButton, SecondaryButton } from "@/components/app/chrome";

export default function CheckoutReturnPage() {
  const [msg, setMsg] = useState("Confirming payment…");
  const [err, setErr] = useState<string | null>(null);
  const [grams, setGrams] = useState<number | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const provider = params.get("provider");
    const order = params.get("order");
    const sessionId = params.get("session_id");
    const paypalOk = params.get("ok");

    async function run() {
      if (provider === "paypal") {
        if (paypalOk === "1") {
          setStatus("paid");
          setMsg(
            "Payment received. Grams reserved — allocation pending certification. Not vaulted metal; BPC mint gated.",
          );
        } else {
          setErr("PayPal confirmation failed or was cancelled.");
        }
        return;
      }
      if (provider === "stripe" && order && sessionId) {
        const res = await fetch("/auth/checkout-stripe-confirm.php", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ orderId: order, sessionId }),
        });
        const data = (await res.json().catch(() => null)) as {
          grams?: number;
          status?: string;
          allocation?: string;
          note?: string;
        } | null;
        if (!res.ok) {
          setErr("Stripe confirmation failed.");
          return;
        }
        if (typeof data?.grams === "number") setGrams(data.grams);
        setStatus(data?.status ?? "paid");
        setMsg(
          data?.note ??
            "Payment confirmed. Reservation recorded — allocation pending certification. BPC mint gated.",
        );
        return;
      }
      setErr("Missing checkout return parameters.");
    }
    void run();
  }, []);

  return (
    <AppPage
      title="Checkout"
      subtitle="Payment → reservation (allocation pending certification)"
    >
      {err ? <Notice tone="err">{err}</Notice> : <Notice tone="ok">{msg}</Notice>}
      {(grams != null || status != null) && (
        <Panel title="Reservation">
          <p className="text-sm text-heading">
            {grams != null ? `~${grams} g reserved` : ""}
            {status != null ? ` · status ${status}` : ""}
          </p>
          <p className="mt-2 text-xs text-muted">
            liveCustody=false · liveVault=false · mint gated
          </p>
        </Panel>
      )}
      <Panel title="Next">
        <p className="mb-4 text-sm text-muted">
          View orders on the dashboard. London vault attestation stays off until a
          custodian is signed — we never claim vaulted or redeemable metal here.
        </p>
        <div className="flex flex-wrap gap-2">
          <Link href="/app/">
            <PrimaryButton>Open dashboard</PrimaryButton>
          </Link>
          <Link href="/app/trade/">
            <SecondaryButton>Back to trade</SecondaryButton>
          </Link>
        </div>
      </Panel>
    </AppPage>
  );
}
