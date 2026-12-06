"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ClipboardList, Home, PanelsTopLeft, ShoppingCart, UserRound } from "lucide-react";
import { useLocale } from "@/i18n/provider";

export function MobileBottomNav() {
  const pathname = usePathname();
  const { tr } = useLocale();
  const [session, setSession] = useState<{ role?: string; cartCount?: number }>({});

  useEffect(() => {
    const controller = new AbortController();
    const refresh = () => {
      fetch("/api/auth/me", { signal: controller.signal, cache: "no-store" })
        .then((r) => (r.ok ? r.json() : {}))
        .then(setSession)
        .catch(() => {});
    };
    refresh();
    window.addEventListener("cartUpdated", refresh);
    return () => {
      controller.abort();
      window.removeEventListener("cartUpdated", refresh);
    };
  }, []);

  if (
    pathname?.startsWith("/admin") ||
    pathname?.startsWith("/seller") ||
    pathname?.startsWith("/auth") ||
    pathname?.startsWith("/checkout")
  ) {
    return null;
  }

  const staff =
    session.role &&
    !session.role.startsWith("SUPPLIER_") &&
    session.role !== "CUSTOMER" &&
    session.role !== "GUEST";
  const accountHref = staff ? "/admin" : "/account";

  return (
    <nav className="mobile-bottom-nav" aria-label={tr("Быстрая навигация")}>
      <Link href="/" aria-current={pathname === "/" ? "page" : undefined}>
        <Home size={20} aria-hidden="true" />
        <span>{tr("Главная")}</span>
      </Link>
      <Link
        href="/catalog"
        aria-current={
          pathname?.startsWith("/catalog") || pathname?.startsWith("/product") ? "page" : undefined
        }
      >
        <PanelsTopLeft size={20} aria-hidden="true" />
        <span>{tr("Каталог")}</span>
      </Link>
      <Link href="/request" aria-current={pathname?.startsWith("/request") ? "page" : undefined}>
        <ClipboardList size={20} aria-hidden="true" />
        <span>{tr("Смета")}</span>
      </Link>
      <Link href="/cart" aria-current={pathname === "/cart" ? "page" : undefined}>
        <span className="mobile-bottom-icon-wrap">
          <ShoppingCart size={20} aria-hidden="true" />
          {Boolean(session.cartCount) && (
            <span className="mobile-bottom-badge">{session.cartCount}</span>
          )}
        </span>
        <span>{tr("Корзина")}</span>
      </Link>
      <Link href={accountHref} aria-current={pathname?.startsWith("/account") ? "page" : undefined}>
        <UserRound size={20} aria-hidden="true" />
        <span>{staff ? tr("Управление") : tr("Кабинет")}</span>
      </Link>
    </nav>
  );
}
