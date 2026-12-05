"use client";

import Link from "next/link";
import { RotateCcw } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { useLocale } from "@/i18n/provider";

export default function GlobalRouteError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { tr } = useLocale();
  return (
    <>
      <SiteHeader />
      <main className="shell">
        <section className="page-head">
          <span className="eyebrow">Stroysnab.tj</span>
          <h1>{tr("Не удалось открыть страницу")}</h1>
          <p>
            {tr(
              "Произошла временная ошибка при загрузке данных. Попробуйте обновить страницу или вернитесь на главную.",
            )}
          </p>
          <div className="hero-actions" style={{ marginTop: 28 }}>
            <button type="button" className="button button-primary" onClick={() => reset()}>
              <RotateCcw size={16} /> {tr("Попробовать снова")}
            </button>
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
