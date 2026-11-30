import { lineBase } from "@/modules/pricing/order-markup";

export function referenceSavings(order: {
  status: string;
  items: Array<{
    referencePriceDirams?: string | null;
    qty: string;
    subtotalDirams: string;
  }>;
}) {
  if (order.status !== "DELIVERED") return null;
  let covered = 0;
  let reference = 0n;
  let actual = 0n;
  for (const item of order.items) {
    if (!item.referencePriceDirams) continue;
    covered++;
    reference += lineBase(BigInt(item.referencePriceDirams), item.qty);
    actual += BigInt(item.subtotalDirams);
  }
  return covered ? { covered, reference, actual, difference: reference - actual } : null;
}
