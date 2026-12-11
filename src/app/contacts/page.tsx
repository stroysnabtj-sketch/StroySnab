import Link from "next/link";
import { ArrowUpRight, Clock, Headphones, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { publicContacts } from "@/modules/system/public-contacts";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { getTranslator } from "@/i18n/server";

export const metadata = { title: "Контакты — Stroysnab.tj" };

export default async function ContactsPage() {
  const tr = await getTranslator();
  const mapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(publicContacts.address)}`;
  return (
    <>
      <SiteHeader />
      <main className="shell">
        <header className="page-head">
          <span className="eyebrow">Stroysnab.tj</span>
          <h1>{tr("Контакты")}</h1>
          <p>{tr("Душанбе · Пн–Сб, 08:00–18:00")}</p>
        </header>
        <section className="contacts-layout" aria-label={tr("Отдел продаж и диспетчерская")}>
          <div className="contacts-cards">
            <a className="contact-card-item" href={publicContacts.phoneHref}>
              <span className="contact-icon-circle" aria-hidden="true">
                <Phone size={20} />
              </span>
              <div className="contact-card-copy">
                <strong>{publicContacts.phone}</strong>
                <span>{tr("Телефон и диспетчерская")}</span>
              </div>
            </a>
            <a
              className="contact-card-item"
              href={publicContacts.whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
            >
              <span className="contact-icon-circle" aria-hidden="true">
                <MessageCircle size={20} />
              </span>
              <div className="contact-card-copy">
                <strong>WhatsApp · {publicContacts.phone}</strong>
                <span>{tr("Быстрый чат с менеджером")}</span>
              </div>
            </a>
            <a className="contact-card-item" href={`mailto:${publicContacts.officeEmail}`}>
              <span className="contact-icon-circle" aria-hidden="true">
                <Mail size={20} />
              </span>
              <div className="contact-card-copy">
                <strong>{publicContacts.officeEmail}</strong>
                <span>{tr("Оптовые заказы и договоры")}</span>
              </div>
            </a>
            <a className="contact-card-item" href={`mailto:${publicContacts.supportEmail}`}>
              <span className="contact-icon-circle" aria-hidden="true">
                <Headphones size={20} />
              </span>
              <div className="contact-card-copy">
                <strong>{publicContacts.supportEmail}</strong>
                <span>{tr("Поддержка покупателей")}</span>
              </div>
            </a>
            <div className="contact-card-item">
              <span className="contact-icon-circle" aria-hidden="true">
                <Clock size={20} />
              </span>
              <div className="contact-card-copy">
                <strong>{tr("Пн–Сб, 08:00–18:00")}</strong>
                <span>{tr("График работы офиса и отгрузок")}</span>
              </div>
            </div>
          </div>

          <aside className="contacts-location-card">
            <div className="contacts-location-map">
              <span className="contacts-map-pin-badge">
                <MapPin size={15} aria-hidden="true" /> {tr("Наш офис")}
              </span>
              <strong className="contacts-map-city">{tr("Душанбе, Таджикистан")}</strong>
            </div>
            <div className="contacts-location-meta">
              <div className="contacts-location-row">
                <MapPin size={18} aria-hidden="true" />
                <span>{tr(publicContacts.address)}</span>
              </div>
              <div className="contacts-location-row">
                <Clock size={18} aria-hidden="true" />
                <span>{tr("Пн–Сб, 08:00–18:00")}</span>
              </div>
              <p className="contacts-location-note">
                {tr(
                  "Приём заявок и расчёт коммерческих предложений на платформе работает круглосуточно.",
                )}
              </p>
            </div>
            <div className="contacts-location-actions">
              <a
                href={mapUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="button button-primary"
              >
                {tr("Открыть на карте")} <ArrowUpRight size={17} aria-hidden="true" />
              </a>
              <Link href="/catalog/request" className="button button-secondary">
                {tr("Запросить расчёт")}
              </Link>
            </div>
          </aside>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
