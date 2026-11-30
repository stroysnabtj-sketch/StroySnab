import { and, inArray, isNull, lte, ne } from "drizzle-orm";
import { orders } from "@/db/schema/orders";
import { deliveryToday } from "@/modules/delivery/preferences";

const awaitingDispatch = ["NEW", "CONFIRMED"];
const deadlineCutoff = (now: Date) => deliveryToday(new Date(now.getTime() + 48 * 60 * 60 * 1000));

export function urgentUnscheduledDelivery(now = new Date()) {
  return and(
    ne(orders.vehicleType, "PICKUP"),
    inArray(orders.status, awaitingDispatch),
    isNull(orders.confirmedDeliveryDate),
    lte(orders.neededByDate, deadlineCutoff(now)),
  );
}

export function deliveryDeadline(
  order: Pick<
    typeof orders.$inferSelect,
    "neededByDate" | "confirmedDeliveryDate" | "status" | "vehicleType"
  >,
  now = new Date(),
) {
  const { neededByDate, confirmedDeliveryDate, status, vehicleType } = order;
  if (!neededByDate || vehicleType === "PICKUP" || ["DELIVERED", "CANCELLED"].includes(status))
    return null;
  if (neededByDate < deliveryToday(now))
    return { tone: "danger", label: "Срок прошёл" } as const;
  if (confirmedDeliveryDate)
    return confirmedDeliveryDate > neededByDate
      ? ({ tone: "warning", label: "Дата позже срока" } as const)
      : ({ tone: "success", label: "По плану" } as const);
  if (!awaitingDispatch.includes(status)) return null;
  return neededByDate <= deadlineCutoff(now)
    ? ({ tone: "warning", label: "Риск: дата не подтверждена" } as const)
    : ({ tone: "neutral", label: "Дата не подтверждена" } as const);
}
