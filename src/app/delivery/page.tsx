import Link from "next/link";
import { ArrowRight, Banknote, Clock, FileCheck2, ShieldCheck, Truck } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { getTranslator } from "@/i18n/server";

export const metadata = { title: "Доставка и оплата — Stroysnab.tj" };

export default async function DeliveryPage() {
  const tr = await getTranslator();
  return (
    <>
      <SiteHeader />
      <main className="shell delivery-page-shell">
        <header className="page-head">
          <span className="eyebrow">{tr("По Таджикистану")}</span>
          <h1>{tr("Доставка и оплата")}</h1>
          <p>
            {tr(
              "Стоимость доставки рассчитывает менеджер после оформления заказа. Машину подбирает диспетчер с учётом веса, объёма и длины груза.",
            )}
          </p>
        </header>

        <section className="delivery-info-grid" aria-label={tr("Условия доставки и оплаты")}>
          <article className="delivery-info-card">
            <span className="delivery-info-icon" aria-hidden="true">
              <Truck size={22} />
            </span>
            <div className="delivery-info-copy">
              <h2>{tr("Доставка на объект")}</h2>
              <p>
                {tr(
                  "Окно прибытия согласуется с покупателем. Статус доставки отображается в кабинете.",
                )}
              </p>
            </div>
          </article>

          <article className="delivery-info-card">
            <span className="delivery-info-icon" aria-hidden="true">
              <Banknote size={22} />
            </span>
            <div className="delivery-info-copy">
              <h2>{tr("Оплата при получении и по счёту")}</h2>
              <p>
                {tr(
                  "Доступны оплата при получении и по счёту по согласованию с менеджером. Цена фиксируется после подтверждения заказа.",
                )}
              </p>
            </div>
          </article>

          <article className="delivery-info-card">
            <span className="delivery-info-icon" aria-hidden="true">
              <Clock size={22} />
            </span>
            <div className="delivery-info-copy">
              <h2>{tr("Согласование даты и окна")}</h2>
              <p>
                {tr(
                  "При оформлении заказа можно выбрать желаемую дату и интервал доставки либо забрать материалы самовывозом со склада.",
                )}
              </p>
            </div>
          </article>

          <article className="delivery-info-card">
            <span className="delivery-info-icon" aria-hidden="true">
              <FileCheck2 size={22} />
            </span>
            <div className="delivery-info-copy">
              <h2>{tr("Единая комплектация и документы")}</h2>
              <p>
                {tr(
                  "Собираем позиции из разных категорий в одну поставку и прикладываем накладную на каждый заказ.",
                )}
              </p>
            </div>
          </article>
        </section>

        <section className="delivery-cta-card">
          <div className="delivery-cta-copy">
            <span className="delivery-cta-badge">
              <ShieldCheck size={15} aria-hidden="true" />
              StroySnab
            </span>
            <h2>{tr("Нужен расчёт доставки под ваш список материалов?")}</h2>
            <p>{tr("Отправьте перечень или фото сметы — подберём транспорт и подготовим предложение.")}</p>
          </div>
          <div className="delivery-cta-actions">
            <Link href="/catalog" className="button button-primary">
              <span>{tr("Перейти в каталог")}</span>
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link href="/request" className="button button-secondary">
              {tr("Отправить список")}
            </Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
