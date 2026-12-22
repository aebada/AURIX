/** Illustrative AURIX Payback math. 1 point = 1 euro cent. Not a live program. */

export function pointsFromSpendCents(spendCents: number, rateBps = 50): number {
  if (spendCents <= 0) return 0;
  return Math.floor((spendCents * rateBps) / 10000);
}

export function voucherCentsFromPoints(points: number): number {
  return Math.max(0, Math.floor(points));
}
