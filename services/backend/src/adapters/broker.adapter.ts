import crypto from "node:crypto";

export interface BrokerOrderRequest {
  userId: string;
  ticker: string;
  side: "BUY" | "SELL";
  shares: number;
  orderType: "MARKET" | "LIMIT";
  limitPriceUsd?: number;
}

export interface BrokerOrderResponse {
  brokerOrderId: string;
  ticker: string;
  side: "BUY" | "SELL";
  shares: number;
  executedPriceUsd: number;
  status: "FILLED" | "PENDING";
  provider: "drivewealth" | "alpaca";
  timestamp: string;
}

export class BrokerAdapter {
  private readonly provider: "drivewealth" | "alpaca" = "alpaca";

  async executeEquityOrder(req: BrokerOrderRequest): Promise<BrokerOrderResponse> {
    const brokerOrderId = `ord_${crypto.randomBytes(10).toString("hex")}`;
    const executedPriceUsd = req.limitPriceUsd || (req.ticker === "GLD" ? 220.5 : 35.8);

    return {
      brokerOrderId,
      ticker: req.ticker,
      side: req.side,
      shares: req.shares,
      executedPriceUsd,
      status: "FILLED",
      provider: this.provider,
      timestamp: new Date().toISOString(),
    };
  }
}

export const brokerAdapter = new BrokerAdapter();
