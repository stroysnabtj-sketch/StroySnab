import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePageUser } from "@/modules/auth/page";
import { getProject } from "@/modules/procurement/projects";
import { PROCUREMENT_LABELS } from "@/modules/procurement/service";
import { CustomerWorkspace } from "@/components/customer-workspace";
import { formatTJS } from "@/modules/system/money";
import { getTranslator } from "@/i18n/server";

const orderLabels: Record<string, string> = {
  NEW: "Новый",
  CONFIRMED: "Подтверждён",
  DISPATCHED: "Отправлен",
  DELIVERED: "Доставлен",
  CANCELLED: "Отменён",
};

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requirePageUser(["CUSTOMER"], `/account/projects/${id}`);
  const [data, tr] = await Promise.all([getProject(user.id, id), getTranslator()]);
  if (!data) notFound();
  return (
    <CustomerWorkspace title={data.project.name} identity={user.phone || user.email}>
      <div className="stack-form">
        <section className="card">
          <p>{data.project.address}</p>
          <dl>
            {data.project.budgetDirams !== null && (
              <>
                <dt>{tr("Бюджет")}</dt>
                <dd>{formatTJS(data.project.budgetDirams)}</dd>
              </>
            )}
            <dt>{tr("Заказано")}</dt>
            <dd>{formatTJS(data.ordered)}</dd>
            <dt>{tr("Оплачено с учётом возвратов")}</dt>
            <dd>{formatTJS(data.paid)}</dd>
          </dl>
        </section>
        <section className="card">
          <h2>{tr("Заявки и КП")}</h2>
          {data.requests.length ? (
            <ul>
              {data.requests.map((request) => (
                <li key={request.id}>
                  <Link className="text-link" href={`/requests/${request.id}`}>
                    {request.number}
                  </Link>
                  {" · "}
                  {tr(PROCUREMENT_LABELS[request.status] ?? request.status)}
                  {request.quote && ` · ${request.quote}`}
                </li>
              ))}
            </ul>
          ) : (
            <p>{tr("Заявок пока нет")}</p>
          )}
        </section>
        <section className="card">
          <h2>{tr("Заказы")}</h2>
          {data.orders.length ? (
            <ul>
              {data.orders.map((order) => (
                <li key={order.id}>
                  <Link className="text-link" href={`/orders/${order.id}`}>
                    {order.number}
                  </Link>
                  {" · "}
                  {tr(orderLabels[order.status] ?? order.status)}
                  {" · "}
                  {formatTJS(order.total)}
                </li>
              ))}
            </ul>
          ) : (
            <p>{tr("Заказов пока нет")}</p>
          )}
        </section>
      </div>
    </CustomerWorkspace>
  );
}
