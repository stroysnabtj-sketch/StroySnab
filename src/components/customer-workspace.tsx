"use client";
import { useLocale } from "@/i18n/provider";
import type { ReactNode } from "react";
import { SiteHeader } from "@/components/site-header";
import { AccountNav } from "@/components/account-nav";
import styles from "./account.module.css";

export function CustomerWorkspace({
  title,
  children,
  actions,
  identity,
  headingClassName,
}: {
  title: string;
  children: ReactNode;
  actions?: ReactNode;
  identity?: string | null;
  headingClassName?: string;
}) {
  const { tr } = useLocale();
  return (
    <>
      <SiteHeader />
      <div className={`shell ${styles.workspace}`}>
        <AccountNav identity={identity ?? undefined} />
        <main className={styles.workspaceContent} id="account-content">
          <header className={[styles.heading, headingClassName].filter(Boolean).join(" ")}>
            <div>
              <h1>{tr(title)}</h1>
            </div>
            {actions}
          </header>
          {children}
        </main>
      </div>
    </>
  );
}
