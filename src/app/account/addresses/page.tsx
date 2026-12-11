import { getTranslator } from "@/i18n/server";
import { requirePageUser } from "@/modules/auth/page";
import { CustomerWorkspace } from "@/components/customer-workspace";
import { AccountSubtabs } from "@/components/account-subtabs";
import { AddressBook } from "@/components/address-fields";
import styles from "@/components/address-fields.module.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "Адреса доставки — Stroysnab.tj" };

const profileTabs = [
  { href: "/account/profile", label: "Личные данные" },
  { href: "/account/addresses", label: "Адреса доставки" },
  { href: "/account/referral", label: "Бонусы за друга" },
];

export default async function AddressesPage() {
  const tr = await getTranslator();
  const user = await requirePageUser(["CUSTOMER"], "/account/addresses");
  return (
    <CustomerWorkspace title={tr("Адреса доставки")} identity={user.phone || user.email}>
      <AccountSubtabs items={profileTabs} ariaLabel="Разделы профиля" />
      <section className={styles.addressPageCard}>
        <AddressBook />
      </section>
    </CustomerWorkspace>
  );
}
