import { publicContacts } from "@/modules/system/public-contacts";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { getTranslator } from "@/i18n/server";
import { Mail, MapPin, MessageCircle, Phone } from "lucide-react";

export const metadata = { title: "Контакты — Stroysnab.tj" };

export default async function ContactsPage() {
  const tr = await getTranslator();
  return (
    <>
      <SiteHeader />
      <main className="shell storefront-contacts">
        <header className="page-head">
          <span className="eyebrow">Stroysnab.tj</span>
          <h1>{tr("Контакты")}</h1>
          <p>{tr("Душанбе · Пн–Сб, 08:00–18:00")}</p>
        </header>
        <section className="content-section prose">
          <h2>{tr("Отдел продаж и диспетчерская")}</h2>
          <p className="storefront-contact-row">
            <Phone aria-hidden="true" size={18} />
            <a className="text-link" href={publicContacts.phoneHref}>
              {publicContacts.phone}
            </a>
          </p>
          <p className="storefront-contact-row">
            <MessageCircle aria-hidden="true" size={18} />
            <a
              className="text-link"
              href={publicContacts.whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
            >
              WhatsApp: {publicContacts.phone}
            </a>
          </p>
          <p className="storefront-contact-row">
            <Mail aria-hidden="true" size={18} />
            <a className="text-link" href={`mailto:${publicContacts.officeEmail}`}>
              {publicContacts.officeEmail}
            </a>
          </p>
          <p className="storefront-contact-row">
            <Mail aria-hidden="true" size={18} />
            <span>
              {tr("Поддержка")}{" "}
              <a className="text-link" href={`mailto:${publicContacts.supportEmail}`}>
                {publicContacts.supportEmail}
              </a>
            </span>
          </p>
          <p className="storefront-contact-row">
            <MapPin aria-hidden="true" size={18} />
            {tr(publicContacts.address)}
          </p>
          <p>{tr("Приём заявок и расчёт коммерческих предложений на платформе работает круглосуточно.")}</p>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
