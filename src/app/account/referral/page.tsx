import { requirePageUser } from "@/modules/auth/page";
import { getReferralSummary } from "@/modules/referrals/service";
import { CustomerWorkspace } from "@/components/customer-workspace";
import { AccountSubtabs } from "@/components/account-subtabs";
import { ReferralPanel } from "@/components/referral-panel";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Бонусы за друга — Stroysnab.tj",
  robots: { index: false, follow: false },
};
const profileTabs = [
  { href: "/account/profile", label: "Личные данные" },
  { href: "/account/addresses", label: "Адреса доставки" },
  { href: "/account/referral", label: "Бонусы за друга" },
];
export default async function ReferralPage() {
  const user = await requirePageUser(["CUSTOMER"], "/account/referral");
  const summary = await getReferralSummary(user.id);
  return (
    <CustomerWorkspace title="Бонусы за друга" identity={user.phone || user.email}>
      <AccountSubtabs items={profileTabs} ariaLabel="Разделы профиля" />
      <ReferralPanel {...summary} />
    </CustomerWorkspace>
  );
}
