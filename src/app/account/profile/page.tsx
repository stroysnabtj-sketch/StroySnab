import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { customers, oauthAccounts } from "@/db/schema";
import { requirePageUser } from "@/modules/auth/page";
import { getOAuthProvidersStatus } from "@/modules/auth/oauth";
import { CustomerWorkspace } from "@/components/customer-workspace";
import { AccountSubtabs } from "@/components/account-subtabs";
import { AvatarUploader } from "@/components/avatar-uploader";
import { LogoutButton } from "@/components/auth/logout-button";
import { ProfilePanel } from "@/components/auth/profile-panel";
import styles from "@/components/account.module.css";
export const dynamic = "force-dynamic";
export const metadata = { title: "Настройки профиля — Stroysnab.tj" };
const profileTabs = [
  { href: "/account/profile", label: "Личные данные" },
  { href: "/account/addresses", label: "Адреса доставки" },
  { href: "/account/referral", label: "Бонусы за друга" },
];
export default async function AccountProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ connection?: string }>;
}) {
  const user = await requirePageUser(["CUSTOMER"], "/account/profile");
  const db = await getDb();
  const [[customer], connections, { connection }] = await Promise.all([
    db.select().from(customers).where(eq(customers.userId, user.id)).limit(1),
    db
      .select({ provider: oauthAccounts.provider })
      .from(oauthAccounts)
      .where(eq(oauthAccounts.userId, user.id)),
    searchParams,
  ]);
  return (
    <CustomerWorkspace title="Профиль и адреса" identity={user.phone || user.email || undefined}>
      <AccountSubtabs items={profileTabs} ariaLabel="Разделы профиля" />
      <AvatarUploader />
      <div className={styles.profileSettingsWrap}>
        <ProfilePanel
          initialName={customer?.fullName ?? ""}
          initialPhone={user.phone ?? ""}
          email={user.email}
          providers={getOAuthProvidersStatus()}
          connectedProviders={connections.map(({ provider }) => provider)}
          connection={connection}
          initialType={customer?.type === "COMPANY" ? "COMPANY" : "PERSON"}
          initialCompanyName={customer?.companyName ?? ""}
          initialTaxId={customer?.taxId ?? ""}
        />
      </div>
      <div className={styles.mobileLogoutBox}>
        <LogoutButton />
      </div>
    </CustomerWorkspace>
  );
}
