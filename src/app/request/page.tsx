import { listProjects } from "@/modules/procurement/projects";
import { configuredDocumentProvider } from "@/modules/procurement/document-provider-settings";
import { eq } from "drizzle-orm";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { ProcurementRequestForm } from "@/components/procurement/request-form";
import { requirePageUser } from "@/modules/auth/page";
import { getDb } from "@/db";
import { customers } from "@/db/schema";
import s from "@/components/procurement/procurement.module.css";
export const dynamic = "force-dynamic";
export const metadata = { title: "Новая заявка — Stroysnab.tj" };
export default async function Page() {
  const user = await requirePageUser(["CUSTOMER"], "/request");
  const [customer] = await (
    await getDb()
  )
    .select()
    .from(customers)
    .where(eq(customers.userId, user.id))
    .limit(1);
  return (
    <>
      <SiteHeader />
      <main className={`shell ${s.page}`}>
        <header
          className={s.head}
          style={{
            maxWidth: 820,
            marginInline: "auto",
            textAlign: "center",
            justifyContent: "center",
          }}
        >
          <h1>Новая заявка</h1>
        </header>
        <ProcurementRequestForm
          projects={await listProjects(user.id)}
          autoPreparation={Boolean(await configuredDocumentProvider())}
          contactName={customer?.fullName ?? ""}
          contactPhone={user.phone ?? ""}
          contactEmail={user.email ?? ""}
        />
      </main>
      <SiteFooter />
    </>
  );
}
