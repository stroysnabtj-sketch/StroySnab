"use client";

import { useState } from "react";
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
  const path = usePathname() ?? "/account";
  const { tr } = useLocale();
  const reduced = useReducedMotion();
  const [pending, setPending] = useState<{ from: string; target: string } | null>(null);

  const effectivePath = pending && pending.from === path ? pending.target : path;

  return (
    <nav className={styles.subtabs} aria-label={tr(ariaLabel)}>
      {items.map((item) => {
        const active = effectivePath === item.href || effectivePath.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            onClick={() => {
              if (item.href !== path) setPending({ from: path, target: item.href });
            }}
          >
            {active && (
              <motion.span
                layoutId="account-subtab-pill"
                className={styles.subtabPill}
                transition={
                  reduced ? { duration: 0 } : { type: "spring", stiffness: 460, damping: 34 }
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
