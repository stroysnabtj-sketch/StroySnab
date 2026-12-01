import { getTranslator } from "@/i18n/server";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { AuthForm } from "./auth-form";
import { PasswordEntry } from "./password-entry";
import { ContactAuthForm } from "./contact-auth-form";
import { LoginMethods } from "./login-methods";
import { t } from "@/i18n";
import { safeAuthDestination } from "@/modules/auth/destination";
import styles from "./auth-experience.module.css";
export async function AuthPage({
  mode,
  next,
  refCode,
  token,
  passwordLogin = false,
  loginExperience,
}: {
  mode: "login" | "register" | "forgot" | "reset";
  next?: string;
  refCode?: string;
  token?: string;
  passwordLogin?: boolean;
  loginExperience?: { channel?: "email" | "sms"; code: boolean; passwordAvailable: boolean };
}) {
  const tr = await getTranslator();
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
  if (loginExperience) {
    const { channel, code, passwordAvailable } = loginExperience;
    const chooser = `/auth/login${destination}`;
    const channelPath = (value: "email" | "sms") =>
      `${chooser}${destination ? "&" : "?"}channel=${value}`;
    return (
      <main className={styles.loginScene}>
        <section className={`${styles.loginPanel} ${code || channel ? styles.loginPanelForm : ""}`}>
          <Link href="/" className={styles.authBrand} aria-label="StroySnab.tj">
            <span aria-hidden="true">S</span> STROYSNAB<small>.TJ</small>
          </Link>
          <h1>{tr(t("auth.loginTitle"))}</h1>
          {code ? (
            <>
              <ContactAuthForm
                key={channel}
                mode="login"
                next={next}
                loginChannel={channel}
                captchaSiteKey={process.env.TURNSTILE_SITE_KEY}
              />
              {passwordAvailable && (
                <Link
                  className={styles.passwordLink}
                  href={channel ? channelPath(channel) : `/auth/password${destination}`}
                >
                  {tr("Войти по паролю")}
                </Link>
              )}
            </>
          ) : channel ? (
            <PasswordEntry
              key={channel}
              next={next}
              channel={channel}
              codeLogin={`${channelPath(channel)}&method=code`}
            />
          ) : (
            <LoginMethods emailHref={channelPath("email")} phoneHref={channelPath("sms")} />
          )}
          <div className={styles.loginLinks}>
            {(channel || code) && <Link href={chooser}>{tr("Другой способ входа")}</Link>}
            <Link href={`/auth/register${destination}`}>{tr("Создать аккаунт")}</Link>
          </div>
        </section>
      </main>
    );
  }
  return (
    <>
      <SiteHeader />
      <main className={`shell ${styles.layout}`}>
        <section className={styles.card}>
          <h1>{tr(t(titleKey))}</h1>
          {!passwordLogin && (mode === "login" || mode === "register" || mode === "forgot") ? (
            <ContactAuthForm
              mode={mode === "forgot" ? "recover" : mode}
              next={next}
              refCode={refCode}
              captchaSiteKey={process.env.TURNSTILE_SITE_KEY}
            />
          ) : passwordLogin && mode === "login" ? (
            <PasswordEntry next={next} codeLogin={codeLogin} />
          ) : (
            <AuthForm mode={mode} next={next} refCode={refCode} token={token} />
          )}
          {mode === "login" && !passwordLogin && (
            <Link className={styles.passwordLink} href={`/auth/password${destination}`}>
              {tr("Войти по паролю")}
            </Link>
          )}
          <div className={styles.switch}>
            {mode === "login" ? (
              <Link href={`/auth/register${destination}`}>{tr("Создать аккаунт")}</Link>
            ) : (
              <Link href={`/auth/login${destination}`}>{tr(t("auth.hasAccount"))}</Link>
            )}
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
