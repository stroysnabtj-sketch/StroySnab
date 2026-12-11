"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowLeft,
  ClipboardList,
  Gift,
  Heart,
  LayoutGrid,
  MapPin,
  Settings,
  ShoppingBag,
} from "lucide-react";
import { useLocale } from "@/i18n/provider";
import { AvatarUploader } from "@/components/avatar-uploader";
import { LogoutButton } from "./auth/logout-button";
import styles from "./account.module.css";

const NAV_ITEMS = [
  {
    href: "/account",
    label: "Обзор",
    icon: LayoutGrid,
    match: (path: string) => path === "/account",
  },
  {
    href: "/account/orders",
    label: "Мои заказы",
    icon: ShoppingBag,
    match: (path: string) =>
      path.startsWith("/account/orders") || path.startsWith("/account/claims"),
  },
  {
    href: "/account/requests",
    label: "Заявки и расчёт",
    icon: ClipboardList,
    match: (path: string) =>
      path.startsWith("/account/requests") || path.startsWith("/account/projects"),
  },
  {
    href: "/favorites",
    label: "Избранное",
    icon: Heart,
    match: (path: string) => path.startsWith("/favorites"),
  },
  {
    href: "/account/addresses",
    label: "Адреса доставки",
    icon: MapPin,
    match: (path: string) => path.startsWith("/account/addresses"),
  },
  {
    href: "/account/referral",
    label: "Бонусы за друга",
    icon: Gift,
    match: (path: string) => path.startsWith("/account/referral"),
  },
  {
    href: "/account/profile",
    label: "Настройки профиля",
    icon: Settings,
    match: (path: string) => path.startsWith("/account/profile"),
  },
];

export function AccountNav({
  identity,
  profileHome = false,
}: {
  identity?: string;
  profileHome?: boolean;
}) {
  const { tr } = useLocale();
  const pathname = usePathname() ?? "/account";
  const reduced = useReducedMotion();

  return (
    <aside
      className={`${styles.accountShellNav} ${profileHome ? styles.accountShellNavHome : ""}`.trim()}
      id="account-navigation"
      aria-label={tr("Навигация кабинета")}
    >
      {!profileHome && (
        <div className={styles.accountMobileTopBar}>
          <Link href="/account" className={styles.accountBackLink}>
            <ArrowLeft size={16} aria-hidden="true" />
            <span>{tr("Назад в профиль")}</span>
          </Link>
          <div className={styles.accountTopRight}>
            <LogoutButton />
          </div>
        </div>
      )}

      <div className={styles.desktopSidebarCard}>
        <div className={styles.desktopSidebarUser}>
          <AvatarUploader compact />
          <div className={styles.desktopSidebarUserMeta}>
            <span>{tr("Личный кабинет")}</span>
            <strong>{identity || tr("Покупатель")}</strong>
          </div>
        </div>

        <nav className={styles.desktopSidebarMenu} aria-label={tr("Разделы кабинета")}>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = item.match(pathname);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`${styles.desktopSidebarLink} ${active ? styles.desktopSidebarLinkActive : ""}`.trim()}
                aria-current={active ? "page" : undefined}
              >
                {active && (
                  <motion.span
                    layoutId="desktop-account-sidebar-pill"
                    className={styles.desktopSidebarActiveBg}
                    transition={
                      reduced
                        ? { duration: 0 }
                        : { type: "spring", stiffness: 420, damping: 34, mass: 0.85 }
                    }
                    aria-hidden="true"
                  />
                )}
                <Icon size={18} aria-hidden="true" />
                <span>{tr(item.label)}</span>
              </Link>
            );
          })}
        </nav>

        <div className={styles.desktopSidebarFooter}>
          <LogoutButton />
        </div>
      </div>
    </aside>
  );
}
