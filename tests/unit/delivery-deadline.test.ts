import { expect, it } from "vitest";
import { deliveryDeadline } from "@/modules/orders/delivery-deadline";

it("assesses delivery deadlines using the local date and the confirmed delivery date", () => {
  const now = new Date("2026-11-29T20:00:00Z");
  const order = {
    neededByDate: "2026-12-02",
    confirmedDeliveryDate: null,
    status: "CONFIRMED",
    vehicleType: "UNASSIGNED",
  };
  expect(deliveryDeadline(order, now)?.tone).toBe("warning");
  expect(deliveryDeadline({ ...order, neededByDate: "2026-12-03" }, now)?.tone).toBe("neutral");
  expect(deliveryDeadline({ ...order, neededByDate: "2026-11-29" }, now)?.tone).toBe("danger");
  expect(deliveryDeadline({ ...order, confirmedDeliveryDate: "2026-12-02" }, now)?.tone).toBe("success");
  expect(deliveryDeadline({ ...order, confirmedDeliveryDate: "2026-12-03" }, now)?.tone).toBe("warning");
  expect(deliveryDeadline({ ...order, status: "DELIVERED" }, now)).toBeNull();
  expect(deliveryDeadline({ ...order, vehicleType: "PICKUP" }, now)).toBeNull();
});
