"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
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
  const reduced = useReducedMotion();

  return (
    <nav className={styles.subtabs} aria-label={tr(ariaLabel)}>
      {items.map((item) => {
        const active = path === item.href || path.startsWith(`${item.href}/`);
        return (
          <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined}>
            {active && (
              <motion.span
                layoutId="account-subtab-pill"
                className={styles.subtabPill}
                transition={
                  reduced ? { duration: 0 } : { type: "spring", stiffness: 500, damping: 38 }
                }
                aria-hidden="true"
              />
            )}
            <span className={styles.subtabLabel}>{tr(item.label)}</span>
          </Link>
        );
      })}
    </nav>
  );
}
