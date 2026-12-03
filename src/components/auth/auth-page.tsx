import { getLocale, getTranslator } from "@/i18n/server";
import Link from "next/link";
import { BrandMark } from "@/components/brand-mark";
import { AuthForm } from "./auth-form";
import { PasswordEntry } from "./password-entry";
import { ContactAuthForm } from "./contact-auth-form";
import { LoginMethods, SocialOAuthButtons } from "./login-methods";
import { t } from "@/i18n";
import { safeAuthDestination } from "@/modules/auth/destination";
import { getOAuthProvidersStatus } from "@/modules/auth/oauth";
import styles from "./auth-experience.module.css";
export async function AuthPage({
  mode,
  next,
  refCode,
  token,
  passwordLogin = false,
  staffSignIn = false,
  loginExperience,
  oauthError,
}: {
  mode: "login" | "register" | "forgot" | "reset";
  next?: string;
  refCode?: string;
  token?: string;
  passwordLogin?: boolean;
  staffSignIn?: boolean;
  loginExperience?: { channel?: "email" | "sms"; code: boolean; passwordAvailable: boolean };
  oauthError?: string;
}) {
  const tr = await getTranslator();
  const staffCopy = staffSignIn
    ? (await getLocale()) === "tg"
      ? {
          title: "Вуруди кормандон",
          hint: "Бо почтаи корӣ ва гузарвожа ворид шавед, сипас рамзи тасдиқро аз паём ворид кунед.",
        }
      : {
          title: "Вход для сотрудников",
          hint: "Войдите с рабочей почтой и паролем, затем подтвердите вход кодом из письма.",
        }
    : undefined;
  const titleKey =
    mode === "login"
      ? "auth.loginTitle"
      : mode === "register"
        ? "auth.registerTitle"
        : mode === "forgot"
          ? "auth.forgotTitle"
          : "auth.resetTitle";
  const destination = next ? `?next=${encodeURIComponent(safeAuthDestination(next))}` : "";
  const codeLogin = `/auth/login${destination ? `${destination}&` : "?"}method=code`;
  const chooser = `/auth/login${destination}`;
  const channelPath = (value: "email" | "sms") =>
    `${chooser}${destination ? "&" : "?"}channel=${value}`;
  const { channel, code, passwordAvailable } = loginExperience ?? {};
  const showMethods = Boolean(loginExperience && !channel && !code);
  const oauth = getOAuthProvidersStatus();

  return (
    <main className={styles.loginScene}>
      <section className={`${styles.loginPanel} ${showMethods ? "" : styles.loginPanelForm}`}>
        <Link href="/" className={styles.authBrand} aria-label="StroySnab.tj">
          <BrandMark light /> STROYSNAB<small>.TJ</small>
        </Link>
        <h1>{staffCopy?.title ?? tr(t(titleKey))}</h1>
        {staffCopy && <p className={styles.providerNotice}>{staffCopy.hint}</p>}
        {showMethods ? (
          <LoginMethods
            emailHref={channelPath("email")}
            phoneHref={channelPath("sms")}
            googleEnabled={oauth.google}
            appleEnabled={oauth.apple}
            next={next}
            oauthError={oauthError}
          />
        ) : mode === "login" && (passwordLogin || (channel && !code)) ? (
          <PasswordEntry
            key={channel}
            next={next}
            channel={staffSignIn ? "email" : channel}
            codeLogin={
              staffSignIn ? undefined : channel ? `${channelPath(channel)}&method=code` : codeLogin
            }
          />
        ) : mode === "reset" ? (
          <AuthForm mode={mode} next={next} token={token} />
        ) : (
          <>
            {mode === "register" && (oauth.google || oauth.apple) && (
              <SocialOAuthButtons
                googleEnabled={oauth.google}
                appleEnabled={oauth.apple}
                next={next}
                refCode={refCode}
              />
            )}
            <ContactAuthForm
              key={`${mode}-${channel ?? ""}`}
              mode={mode === "forgot" ? "recover" : mode}
              next={next}
              refCode={refCode}
              loginChannel={channel}
              captchaSiteKey={process.env.TURNSTILE_SITE_KEY}
            />
          </>
        )}
        {code && passwordAvailable && (
          <Link
            className={styles.passwordLink}
            href={channel ? channelPath(channel) : `/auth/password${destination}`}
          >
            {tr("Войти по паролю")}
          </Link>
        )}
        <div className={styles.loginLinks}>
          {mode === "login" ? (
            <>
              {!showMethods && (
                <Link href={staffSignIn ? "/auth/login" : chooser}>
                  {tr("Другой способ входа")}
                </Link>
              )}
              {!staffSignIn && (
                <Link href={`/auth/register${destination}`}>{tr("Создать аккаунт")}</Link>
              )}
            </>
          ) : (
            <Link href={chooser}>{tr(t("auth.hasAccount"))}</Link>
          )}
        </div>
      </section>
    </main>
  );
}
