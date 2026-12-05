import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { getTranslator } from "@/i18n/server";

export default async function NotFoundPage() {
  const tr = await getTranslator();
  return (
    <>
      <SiteHeader />
      <main className="shell">
        <section className="page-head">
          <span className="eyebrow">404 · Stroysnab.tj</span>
          <h1>{tr("Страница не найдена")}</h1>
          <p>
            {tr(
              "Возможно, ссылка устарела или товар был перемещён. Перейдите в каталог или вернитесь на главную страницу.",
            )}
          </p>
          <div className="hero-actions" style={{ marginTop: 28 }}>
            <Link href="/catalog" className="button button-primary">
              {tr("Перейти в каталог")} <ArrowRight size={16} />
            </Link>
            <Link href="/" className="button button-secondary">
              {tr("На главную")}
            </Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
