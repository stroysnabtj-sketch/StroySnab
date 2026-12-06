"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ClipboardList, Home, PanelsTopLeft, ShoppingCart, UserRound } from "lucide-react";
import { useLocale } from "@/i18n/provider";

export function MobileBottomNav() {
  const pathname = usePathname();
  const { tr } = useLocale();
  const reduced = useReducedMotion();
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

  const isHome = pathname === "/";
  const isCatalog = Boolean(pathname?.startsWith("/catalog") || pathname?.startsWith("/product"));
  const isRequest = Boolean(pathname?.startsWith("/request"));
  const isCart = pathname === "/cart";
  const isAccount = Boolean(pathname?.startsWith("/account"));

  const pillTransition = reduced
    ? { duration: 0 }
    : { type: "spring" as const, stiffness: 520, damping: 38 };

  return (
    <nav className="mobile-bottom-nav" aria-label={tr("Быстрая навигация")}>
      <Link href="/" aria-current={isHome ? "page" : undefined}>
        {isHome && (
          <motion.span
            layoutId="mobile-bottom-indicator"
            className="mobile-bottom-indicator"
            transition={pillTransition}
            aria-hidden="true"
          />
        )}
        <Home size={20} aria-hidden="true" />
        <span>{tr("Главная")}</span>
      </Link>
      <Link href="/catalog" aria-current={isCatalog ? "page" : undefined}>
        {isCatalog && (
          <motion.span
            layoutId="mobile-bottom-indicator"
            className="mobile-bottom-indicator"
            transition={pillTransition}
            aria-hidden="true"
          />
        )}
        <PanelsTopLeft size={20} aria-hidden="true" />
        <span>{tr("Каталог")}</span>
      </Link>
      <Link href="/request" aria-current={isRequest ? "page" : undefined}>
        {isRequest && (
          <motion.span
            layoutId="mobile-bottom-indicator"
            className="mobile-bottom-indicator"
            transition={pillTransition}
            aria-hidden="true"
          />
        )}
        <ClipboardList size={20} aria-hidden="true" />
        <span>{tr("Смета")}</span>
      </Link>
      <Link href="/cart" aria-current={isCart ? "page" : undefined}>
        {isCart && (
          <motion.span
            layoutId="mobile-bottom-indicator"
            className="mobile-bottom-indicator"
            transition={pillTransition}
            aria-hidden="true"
          />
        )}
        <span className="mobile-bottom-icon-wrap">
          <ShoppingCart size={20} aria-hidden="true" />
          {Boolean(session.cartCount) && (
            <span key={session.cartCount} className="mobile-bottom-badge">
              {session.cartCount}
            </span>
          )}
        </span>
        <span>{tr("Корзина")}</span>
      </Link>
      <Link href={accountHref} aria-current={isAccount ? "page" : undefined}>
        {isAccount && (
          <motion.span
            layoutId="mobile-bottom-indicator"
            className="mobile-bottom-indicator"
            transition={pillTransition}
            aria-hidden="true"
          />
        )}
        <UserRound size={20} aria-hidden="true" />
        <span>{staff ? tr("Управление") : tr("Кабинет")}</span>
      </Link>
    </nav>
  );
}
