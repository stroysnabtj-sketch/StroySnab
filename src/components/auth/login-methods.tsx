"use client";

import Link from "next/link";
import { useState } from "react";
import { Mail, Phone } from "lucide-react";
import { useLocale } from "@/i18n/provider";
import styles from "./auth-experience.module.css";

function AppleIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M17.05 12.3c.03 3.15 2.76 4.2 2.79 4.21-.02.07-.44 1.5-1.45 2.98-.88 1.28-1.8 2.56-3.23 2.58-1.4.03-1.85-.83-3.46-.83s-2.1.8-3.43.86c-1.39.05-2.44-1.39-3.33-2.66-1.8-2.61-3.18-7.39-1.33-10.6.92-1.6 2.57-2.61 4.35-2.64 1.36-.03 2.64.92 3.47.92.83 0 2.39-1.14 4.02-.97.68.03 2.59.28 3.82 2.08-.1.06-2.28 1.33-2.25 4.07ZM14.42 4.43c.74-.9 1.24-2.13 1.1-3.36-1.06.04-2.35.7-3.11 1.6-.68.79-1.28 2.05-1.12 3.25 1.18.09 2.39-.6 3.13-1.49Z" />
    </svg>
  );
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.24 5.48-4.76 7.18l7.73 6c4.51-4.16 7.07-10.28 7.07-17.65Z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59C10.05 27.14 9.77 25.6 9.77 24s.28-3.14.77-4.59l-7.98-6.19A23.9 23.9 0 0 0 0 24c0 3.87.93 7.53 2.56 10.78l7.97-6.19Z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.91-5.8l-7.73-6C30.03 37.65 27.26 38.5 24 38.5c-6.26 0-11.57-4.22-13.47-9.91l-7.97 6.19C6.51 42.62 14.62 48 24 48Z"
      />
    </svg>
  );
}

function buildOAuthHref(provider: "google" | "apple", next?: string, refCode?: string): string {
  const params = new URLSearchParams();
  if (next) params.set("next", next);
  if (refCode) params.set("ref", refCode);
  const qs = params.toString();
  return qs ? `/api/auth/oauth/${provider}?${qs}` : `/api/auth/oauth/${provider}`;
}

const oauthErrors: Record<string, string> = {
  cancelled: "Вход был отменён. Выберите удобный способ входа.",
  forbidden: "Сотрудники входят только по рабочей почте и коду подтверждения.",
  unavailable: "Этот способ входа пока не подключён.",
  link_required: "Войдите по коду из письма и подключите Google или Apple в профиле.",
  failed: "Не удалось выполнить вход. Попробуйте ещё раз.",
};

export function SocialOAuthButtons({
  googleEnabled,
  appleEnabled,
  next,
  refCode,
}: {
  googleEnabled: boolean;
  appleEnabled: boolean;
  next?: string;
  refCode?: string;
}) {
  const { tr } = useLocale();
  if (!googleEnabled && !appleEnabled) return null;
  return (
    <div className={styles.loginMethods} style={{ marginBottom: 14 }}>
      {appleEnabled && (
        <a className={styles.providerButton} href={buildOAuthHref("apple", next, refCode)}>
          <AppleIcon />
          {tr("Продолжить с Apple")}
        </a>
      )}
      {googleEnabled && (
        <a className={styles.providerButton} href={buildOAuthHref("google", next, refCode)}>
          <GoogleIcon />
          {tr("Продолжить с Google")}
        </a>
      )}
    </div>
  );
}

export function LoginMethods({
  emailHref,
  phoneHref,
  googleEnabled = false,
  appleEnabled = false,
  next,
  oauthError,
}: {
  emailHref: string;
  phoneHref: string;
  googleEnabled?: boolean;
  appleEnabled?: boolean;
  next?: string;
  oauthError?: string;
}) {
  const { tr } = useLocale();
  const [provider, setProvider] = useState<"Apple" | "Google" | null>(null);
  const errorText = oauthError ? oauthErrors[oauthError] ?? oauthErrors.failed : null;

  return (
    <>
      <div className={styles.loginMethods}>
        {appleEnabled ? (
          <a className={styles.providerButton} href={buildOAuthHref("apple", next)}>
            <AppleIcon />
            {tr("Продолжить с Apple")}
          </a>
        ) : (
          <button
            type="button"
            className={styles.providerButton}
            onClick={() => setProvider("Apple")}
          >
            <AppleIcon />
            {tr("Продолжить с Apple")}
          </button>
        )}
        {googleEnabled ? (
          <a className={styles.providerButton} href={buildOAuthHref("google", next)}>
            <GoogleIcon />
            {tr("Продолжить с Google")}
          </a>
        ) : (
          <button
            type="button"
            className={styles.providerButton}
            onClick={() => setProvider("Google")}
          >
            <GoogleIcon />
            {tr("Продолжить с Google")}
          </button>
        )}
        <Link className={styles.contactButton} href={emailHref}>
          <Mail aria-hidden="true" /> {tr("Продолжить с почтой")}
        </Link>
        <Link className={styles.contactButton} href={phoneHref}>
          <Phone aria-hidden="true" /> {tr("Продолжить с телефоном")}
        </Link>
      </div>
      <div className={styles.providerNotice} role="status">
        {provider
          ? tr(
              provider === "Apple"
                ? "Вход через Apple пока недоступен."
                : "Вход через Google пока недоступен.",
            )
          : errorText
            ? tr(errorText)
            : null}
      </div>
    </>
  );
}
