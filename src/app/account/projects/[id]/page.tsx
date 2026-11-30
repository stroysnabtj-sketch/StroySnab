import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePageUser } from "@/modules/auth/page";
import { getProject } from "@/modules/procurement/projects";
import { PROCUREMENT_LABELS } from "@/modules/procurement/service";
import { CustomerWorkspace } from "@/components/customer-workspace";
import { ProjectForm } from "@/components/project-form";
import { ProjectEstimateForm } from "@/components/project-estimate-form";
import { getEstimateReport } from "@/modules/procurement/estimates";
import { projectStatusLabels } from "@/modules/procurement/project-status";
import { formatTJS, fromDirams } from "@/modules/system/money";
import { formatDate } from "@/i18n";
import { getLocale, getTranslator } from "@/i18n/server";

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
  const [data, tr, locale] = await Promise.all([
    getProject(user.id, id),
    getTranslator(),
    getLocale(),
  ]);
  if (!data) notFound();
  const { project } = data;
  const estimate = await getEstimateReport(user.id, id);
  const money = (value: bigint | null) => (value === null ? "—" : formatTJS(value));
  return (
    <CustomerWorkspace title={data.project.name} identity={user.phone || user.email}>
      <div className="stack-form">
        <section className="card">
          <p>{data.project.address}</p>
          <dl>
            <dt>{tr("Статус объекта")}</dt>
            <dd>{tr(projectStatusLabels[project.status])}</dd>
            {project.deadline && (
              <>
                <dt>{tr("Крайний срок")}</dt>
                <dd>
                  <time dateTime={project.deadline}>{formatDate(project.deadline, locale)}</time>
                </dd>
              </>
            )}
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
        <details className="card">
          <summary>{tr("Изменить объект")}</summary>
          <ProjectForm
            project={{
              id: project.id,
              name: project.name,
              address: project.address,
              status: project.status,
              deadline: project.deadline,
              budget: project.budgetDirams === null ? "" : fromDirams(project.budgetDirams),
            }}
          />
        </details>
        <section className="card stack-form">
          <h2>{tr("Смета и фактические расходы")}</h2>
          {estimate && (
            <>
              <p>
                {estimate.filename} · {tr("Всего по смете")} {formatTJS(estimate.planned)}
              </p>
              {estimate.covered > 0 && (
                <p>
                  {tr("Разница по доставленному объёму")} {formatTJS(estimate.difference)}
                  {" · "}
                  {tr("Сопоставлено позиций")} {estimate.covered}/{estimate.lines.length}
                </p>
              )}
              <div style={{ overflowX: "auto" }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      {[
                        "Позиция",
                        "Количество",
                        "По смете",
                        "По текущим ценам",
                        "Смета на доставленный объём",
                        "Факт",
                        "Разница",
                        "Статус",
                      ].map((label) => (
                        <th key={label} scope="col">
                          {tr(label)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {estimate.lines.map((line, index) => (
                      <tr key={index}>
                        <td>{line.name}</td>
                        <td>
                          {line.quantity} {line.unit}
                        </td>
                        <td>{money(line.planned)}</td>
                        <td>{money(line.current)}</td>
                        <td>{money(line.comparable)}</td>
                        <td>{money(line.actual)}</td>
                        <td>{money(line.difference)}</td>
                        <td>
                          {tr(
                            line.duplicate
                              ? "Повтор в смете"
                              : !line.productId
                                ? "Товар не сопоставлен"
                                : line.actual === null
                                  ? "Ожидает поставки"
                                  : "Сопоставлено",
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <a
                className="button button-secondary"
                href={`/api/account/projects/${id}/estimate/pdf`}
              >
                {tr("Скачать PDF")}
              </a>
            </>
          )}
          <ProjectEstimateForm
            id={id}
            available={
              estimate?.lines.filter((line) => line.offerId && !line.duplicate).length ?? 0
            }
          />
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
