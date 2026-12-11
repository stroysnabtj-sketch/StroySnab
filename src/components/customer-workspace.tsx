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
  immersiveMobile = false,
  profileHome = false,
}: {
  title: string;
  children: ReactNode;
  actions?: ReactNode;
  identity?: string | null;
  headingClassName?: string;
  immersiveMobile?: boolean;
  profileHome?: boolean;
}) {
  const { tr } = useLocale();
  const isProfileHome = profileHome || immersiveMobile;
  return (
    <>
      <SiteHeader className={isProfileHome ? "account-immersive-header" : ""} />
      <div
        className={`shell ${styles.workspace} ${styles.modernAccountShell} ${isProfileHome ? styles.immersiveWorkspace : styles.subpageWorkspace}`.trim()}
      >
        <AccountNav identity={identity ?? undefined} profileHome={isProfileHome} />
        <main className={styles.workspaceContent} id="account-content">
          {!isProfileHome && (
            <header className={[styles.heading, headingClassName].filter(Boolean).join(" ")}>
              <div>
                <h1>{tr(title)}</h1>
              </div>
              {actions}
            </header>
          )}
          {children}
        </main>
      </div>
    </>
  );
}
