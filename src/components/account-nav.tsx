"use client";
import { useState } from "react";
import { useLocale } from "@/i18n/provider";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import { UserRound, ShoppingBag, ClipboardList, LayoutDashboard, Heart } from "lucide-react";
import { LogoutButton } from "./auth/logout-button";
import styles from "./account.module.css";

export function AccountNav({ identity }: { identity?: string }) {
  const { tr } = useLocale();
  const path = usePathname() ?? "/account";
  const reduced = useReducedMotion();
  const [pending, setPending] = useState<{ from: string; target: string } | null>(null);

  const effectivePath = pending && pending.from === path ? pending.target : path;

  const items = [
    {
      href: "/account",
      label: "Обзор",
      mobileLabel: "Главное",
      icon: LayoutDashboard,
      match: (p: string) => p === "/account",
    },
    {
      href: "/account/orders",
      label: "Мои заказы",
      mobileLabel: "Заказы",
      icon: ShoppingBag,
      match: (p: string) =>
        p === "/account/orders" ||
        p.startsWith("/account/orders/") ||
        p.startsWith("/account/claims"),
    },
    {
      href: "/account/requests",
      label: "Расчёт по списку",
      mobileLabel: "Сметы",
      icon: ClipboardList,
      match: (p: string) =>
        p.startsWith("/account/requests") ||
        p.startsWith("/account/procurement") ||
        p.startsWith("/account/projects"),
    },
    {
      href: "/favorites",
      label: "Избранное",
      mobileLabel: "Избранное",
      icon: Heart,
      match: (p: string) => p === "/favorites",
    },
    {
      href: "/account/profile",
      label: "Профиль и адреса",
      mobileLabel: "Профиль",
      icon: UserRound,
      match: (p: string) =>
        p.startsWith("/account/profile") ||
        p.startsWith("/account/addresses") ||
        p.startsWith("/account/referral") ||
        p.startsWith("/account/security"),
    },
  ];

  const pillTransition = reduced
    ? { duration: 0 }
    : { type: "spring" as const, stiffness: 460, damping: 34 };

  return (
    <aside className={styles.accountSidebar}>
      <nav className={styles.mobileAccountTabs} aria-label={tr("Личный кабинет")}>
        {items.map(({ href, mobileLabel, icon: Icon, match }) => {
          const active = match(effectivePath);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              onClick={() => {
                if (href !== path) setPending({ from: path, target: href });
              }}
            >
              {active && (
                <motion.span
                  layoutId="account-mobile-pill"
                  className={styles.mobileTabPill}
                  transition={pillTransition}
                  aria-hidden="true"
                />
              )}
              <Icon size={15} aria-hidden="true" />
              <span>{tr(mobileLabel)}</span>
            </Link>
          );
        })}
      </nav>
      <div className={styles.sidebarBody} id="account-navigation">
        <span className={styles.sidebarTitle}>{tr("Мой кабинет")}</span>
        <nav className={styles.nav} aria-label={tr("Личный кабинет")}>
          {items.map(({ href, label, icon: Icon, match }) => {
            const active = match(effectivePath);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                onClick={() => {
                  if (href !== path) setPending({ from: path, target: href });
                }}
              >
                {active && (
                  <motion.span
                    layoutId="account-desktop-pill"
                    className={styles.desktopNavPill}
                    transition={pillTransition}
                    aria-hidden="true"
                  />
                )}
                <Icon size={18} aria-hidden="true" />
                <span>{tr(label)}</span>
              </Link>
            );
          })}
        </nav>
        <div className={styles.sidebarBottom}>
          {identity && <span>{identity}</span>}
          <LogoutButton />
        </div>
      </div>
    </aside>
  );
}
