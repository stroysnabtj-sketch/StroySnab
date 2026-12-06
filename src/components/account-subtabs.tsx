"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLocale } from "@/i18n/provider";
import styles from "./account.module.css";

export function AccountSubtabs({
  items,
  ariaLabel,
}: {
  items: Array<{ href: string; label: string }>;
  ariaLabel: string;
}) {
  const path = usePathname();
  const { tr } = useLocale();

  return (
    <nav className={styles.subtabs} aria-label={tr(ariaLabel)}>
      {items.map((item) => {
        const active = path === item.href || path.startsWith(`${item.href}/`);
        return (
          <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined}>
            {tr(item.label)}
          </Link>
        );
      })}
    </nav>
  );
}
