"use client";
import { useLocale } from "@/i18n/provider";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import { UserRound, ShoppingBag, ClipboardList, LayoutDashboard, Heart } from "lucide-react";
import { LogoutButton } from "./auth/logout-button";
import styles from "./account.module.css";

export function AccountNav({ identity }: { identity?: string }) {
  const { tr } = useLocale();
  const path = usePathname();
  const reduced = useReducedMotion();
  const items = [
    {
      href: "/account",
      label: "Обзор",
      mobileLabel: "Главное",
      icon: LayoutDashboard,
      match: () => path === "/account",
    },
    {
      href: "/account/orders",
      label: "Мои заказы",
      mobileLabel: "Заказы",
      icon: ShoppingBag,
      match: () =>
        path === "/account/orders" ||
        path.startsWith("/account/orders/") ||
        path.startsWith("/account/claims"),
    },
    {
      href: "/account/requests",
      label: "Расчёт по списку",
      mobileLabel: "Сметы",
      icon: ClipboardList,
      match: () =>
        path.startsWith("/account/requests") ||
        path.startsWith("/account/procurement") ||
        path.startsWith("/account/projects"),
    },
    {
      href: "/favorites",
      label: "Избранное",
      mobileLabel: "Избранное",
      icon: Heart,
      match: () => path === "/favorites",
    },
    {
      href: "/account/profile",
      label: "Профиль и адреса",
      mobileLabel: "Профиль",
      icon: UserRound,
      match: () =>
        path.startsWith("/account/profile") ||
        path.startsWith("/account/addresses") ||
        path.startsWith("/account/referral") ||
        path.startsWith("/account/security"),
    },
  ];

  return (
    <aside className={styles.accountSidebar}>
      <nav className={styles.mobileAccountTabs} aria-label={tr("Личный кабинет")}>
        {items.map(({ href, mobileLabel, icon: Icon, match }) => {
          const active = match();
          return (
            <Link key={href} href={href} aria-current={active ? "page" : undefined}>
              {active && (
                <motion.span
                  layoutId="account-mobile-pill"
                  className={styles.mobileTabPill}
                  transition={
                    reduced ? { duration: 0 } : { type: "spring", stiffness: 500, damping: 38 }
                  }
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
          {items.map(({ href, label, icon: Icon, match }) => (
            <Link key={href} href={href} aria-current={match() ? "page" : undefined}>
              <Icon size={18} aria-hidden="true" />
              {tr(label)}
            </Link>
          ))}
        </nav>
        <div className={styles.sidebarBottom}>
          {identity && <span>{identity}</span>}
          <LogoutButton />
        </div>
      </div>
    </aside>
  );
}
