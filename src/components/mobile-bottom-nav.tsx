"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ClipboardList, Home, PanelsTopLeft, ShoppingCart, UserRound } from "lucide-react";
import { useLocale } from "@/i18n/provider";

export function MobileBottomNav() {
  const pathname = usePathname() ?? "/";
  const { tr } = useLocale();
  const reduced = useReducedMotion();
  const [session, setSession] = useState<{ role?: string; cartCount?: number }>({});
  const [pending, setPending] = useState<{ from: string; target: string } | null>(null);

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
    pathname.startsWith("/admin") ||
    pathname.startsWith("/seller") ||
    pathname.startsWith("/auth") ||
    pathname.startsWith("/checkout")
  ) {
    return null;
  }

  const staff =
    session.role &&
    !session.role.startsWith("SUPPLIER_") &&
    session.role !== "CUSTOMER" &&
    session.role !== "GUEST";
  const accountHref = staff ? "/admin" : "/account";

  const effectivePath = pending && pending.from === pathname ? pending.target : pathname;

  const navItems = [
    {
      href: "/",
      label: tr("Главная"),
      icon: Home,
      isActive: effectivePath === "/",
      badge: 0,
    },
    {
      href: "/catalog",
      label: tr("Каталог"),
      icon: PanelsTopLeft,
      isActive: effectivePath.startsWith("/catalog") || effectivePath.startsWith("/product"),
      badge: 0,
    },
    {
      href: "/request",
      label: tr("Смета"),
      icon: ClipboardList,
      isActive: effectivePath.startsWith("/request"),
      badge: 0,
    },
    {
      href: "/cart",
      label: tr("Корзина"),
      icon: ShoppingCart,
      isActive: effectivePath === "/cart",
      badge: session.cartCount ?? 0,
    },
    {
      href: accountHref,
      label: staff ? tr("Управление") : tr("Кабинет"),
      icon: UserRound,
      isActive: effectivePath.startsWith("/account") || effectivePath === "/favorites",
      badge: 0,
    },
  ];

  const pillTransition = reduced
    ? { duration: 0 }
    : { type: "spring" as const, stiffness: 420, damping: 32, mass: 0.85 };
  const iconSpring = { type: "spring" as const, stiffness: 460, damping: 24 };

  return (
    <nav className="mobile-bottom-nav" aria-label={tr("Быстрая навигация")}>
      {navItems.map(({ href, label, icon: Icon, isActive, badge }) => (
        <Link
          key={href}
          href={href}
          aria-current={isActive ? "page" : undefined}
          onClick={() => {
            if (href !== pathname) setPending({ from: pathname, target: href });
          }}
        >
          {isActive && (
            <motion.span
              layoutId="mobile-dock-pill"
              className="mobile-bottom-pill"
              transition={pillTransition}
              aria-hidden="true"
            />
          )}
          <motion.span
            className="mobile-bottom-icon-wrap"
            data-cart-target={href === "/cart" ? "" : undefined}
            animate={
              reduced
                ? undefined
                : isActive
                  ? { y: -1.5, scale: 1.08 }
                  : { y: 0, scale: 1 }
            }
            transition={reduced ? { duration: 0 } : iconSpring}
          >
            <Icon size={19} aria-hidden="true" />
            {badge > 0 && (
              <span key={badge} className="mobile-bottom-badge">
                {badge}
              </span>
            )}
          </motion.span>
          <span className="mobile-bottom-label">{label}</span>
        </Link>
      ))}
    </nav>
  );
}
