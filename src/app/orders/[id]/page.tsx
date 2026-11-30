import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { currentUserId } from "@/modules/cart/service";
import { optionalUser } from "@/modules/auth/session";
import { hasPermission } from "@/modules/rbac/permissions";
import { getManagedOrder, getOrder } from "@/modules/orders/service";
import { OrderStatusDashboard } from "@/components/order-status-dashboard";
import { getOrderPaymentSummary } from "@/modules/orders/payment-service";
import { customerOrderView } from "@/modules/orders/customer-view";
import { referenceSavings } from "@/modules/orders/reference-savings";
import { formatTJS } from "@/modules/system/money";
import { getTranslator } from "@/i18n/server";

export const metadata: Metadata = {
  title: "Статус заказа | Stroysnab.tj",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function OrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ access?: string }>;
}) {
  const [{ id }, { access }] = await Promise.all([params, searchParams]);
  if (typeof access === "string" && access)
    redirect(`/orders/${encodeURIComponent(id)}/access?token=${encodeURIComponent(access)}`);
  const jar = await cookies();
  const actor = await optionalUser();
  const order =
    actor && hasPermission(actor.role, "orders:read")
      ? await getManagedOrder(actor, id)
      : await getOrder(id, {
          userId: await currentUserId(),
          guestToken: jar.get(`kh_order_${id}`)?.value,
        });

  if (!order) notFound();
  const [payment, tr] = await Promise.all([getOrderPaymentSummary(id), getTranslator()]);
  const comparison = referenceSavings(order);

  return (
    <>
      <SiteHeader />
      <main className="shell">
        <OrderStatusDashboard
          order={customerOrderView(order)}
          claimHref={
            actor?.role === "CUSTOMER" &&
            actor.customerId === order.customerId &&
            order.status === "DELIVERED" &&
            order.items.length > 0
              ? `/account/claims/new?order=${order.id}`
              : undefined
          }
          guestRegistrationHref={
            !actor && !order.customerId
              ? `/auth/register?next=${encodeURIComponent(`/orders/${order.id}`)}`
              : undefined
          }
          payment={{
            status: payment.status,
            paidDirams: payment.paidDirams,
            balanceDirams: payment.balanceDirams,
          }}
        />
        {comparison && (
          <section className="card">
            <h2>{tr("Сравнение цен по заказу")}</h2>
            <p>
              {tr("Сопоставлено позиций")} {comparison.covered}/{order.items.length}
            </p>
            <dl>
              <dt>{tr("По ценам сравнения")}</dt>
              <dd>{formatTJS(comparison.reference)}</dd>
              <dt>{tr("Факт")}</dt>
              <dd>{formatTJS(comparison.actual)}</dd>
              <dt>{tr("Разница")}</dt>
              <dd>{formatTJS(comparison.difference)}</dd>
            </dl>
          </section>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
