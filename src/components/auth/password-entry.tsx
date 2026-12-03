"use client";

import { useState } from "react";
import Link from "next/link";
import { useLocale } from "@/i18n/provider";
import { AuthForm } from "./auth-form";
import styles from "./auth-experience.module.css";

export function PasswordEntry({
  next,
  codeLogin,
  channel,
}: {
  next?: string;
  codeLogin?: string;
  channel?: "email" | "sms";
}) {
  const { tr } = useLocale();
  const [confirming, setConfirming] = useState(false);
  return (
    <>
      <AuthForm
        key={channel}
        mode="login"
        next={next}
        loginChannel={channel}
        onChallengeChange={setConfirming}
      />
      {!confirming && codeLogin && (
        <Link className={styles.passwordLink} href={codeLogin}>
          {tr("Войти по коду")}
        </Link>
      )}
    </>
  );
}
