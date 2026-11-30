import { notFound } from "next/navigation";
import { CustomerWorkspace } from "@/components/customer-workspace";
import { OrderClaimForm } from "@/components/order-claim-form";
import { requirePageUser } from "@/modules/auth/page";
import { getOrder } from "@/modules/orders/service";

export const metadata = { title: "Новая рекламация — Stroysnab.tj" };

export default async function NewOrderClaim({
  searchParams,
}: {
  searchParams: Promise<{ order?: string }>;
}) {
  const { order: orderId } = await searchParams;
  if (typeof orderId !== "string") notFound();
  const actor = await requirePageUser(["CUSTOMER"], `/account/claims/new?order=${encodeURIComponent(orderId)}`);
  const order = await getOrder(orderId, { userId: actor.id });
  if (!order || order.status !== "DELIVERED" || !order.items.length) notFound();
  const items = order.items.map(({ id, productName, sku }) => ({ id, productName, sku }));
  return (
    <CustomerWorkspace title="Есть замечание" identity={actor.phone}>
      <p className="muted">{order.orderNumber}</p>
      <OrderClaimForm orderId={order.id} items={items} />
    </CustomerWorkspace>
  );
}
