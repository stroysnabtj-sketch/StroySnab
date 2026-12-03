import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { customers, oauthAccounts } from "@/db/schema";
import { requirePageUser } from "@/modules/auth/page";
import { getOAuthProvidersStatus } from "@/modules/auth/oauth";
import { CustomerWorkspace } from "@/components/customer-workspace";
import { ProfilePanel } from "@/components/auth/profile-panel";
export const dynamic = "force-dynamic";
export const metadata = { title: "Настройки профиля — Stroysnab.tj" };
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
    <CustomerWorkspace title="Профиль" identity={user.phone || user.email || undefined}>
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
    </CustomerWorkspace>
  );
}
