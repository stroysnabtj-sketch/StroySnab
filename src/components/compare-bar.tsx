"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, Scale, X } from "lucide-react";
import { useLocale } from "@/i18n/provider";
import { clearCompare, useCompareIds } from "./shopper-lists";

export function CompareBar() {
  const pathname = usePathname();
  const { tr } = useLocale();
  const compareIds = useCompareIds();

  if (
    !compareIds.length ||
    pathname === "/compare" ||
    pathname?.startsWith("/admin") ||
    pathname?.startsWith("/auth") ||
    pathname?.startsWith("/checkout")
  ) {
    return null;
  }

  return (
    <aside className="compare-bar" aria-label={tr("Сравнение товаров")}>
      <div className="shell compare-bar-inner">
        <div className="compare-bar-info">
          <Scale size={18} aria-hidden="true" />
          <span>
            {tr("В сравнении")}: <strong>{compareIds.length}</strong> / 4
          </span>
        </div>
        <div className="compare-bar-actions">
          <Link href="/compare" className="button button-primary compare-bar-btn">
            {tr("Сравнить")} <ArrowRight size={16} aria-hidden="true" />
          </Link>
          <button
            type="button"
            className="compare-bar-clear"
            onClick={() => clearCompare()}
            aria-label={tr("Очистить сравнение")}
          >
            <X size={16} aria-hidden="true" />
            <span>{tr("Очистить")}</span>
          </button>
        </div>
      </div>
    </aside>
  );
}
