"use client";
import { useLocale } from "@/i18n/provider";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Mail, Monitor, Phone, ShieldCheck, UserRound } from "lucide-react";
import { Button, Field, Input, Select } from "@/components/ui";
import { t, formatDateTime } from "@/i18n";
import styles from "@/components/account.module.css";
import profile from "./profile-panel.module.css";
import { ContactLink } from "./contact-link";

type Session = {
  id: string;
  ip: string | null;
  userAgent: string | null;
  createdAt: string;
  expiresAt: string;
};

function formatUserAgent(ua: string | null): string | null {
  if (!ua) return null;
  const browser = /Edg\//.test(ua)
    ? "Microsoft Edge"
    : /OPR\/|Opera/.test(ua)
      ? "Opera"
      : /Chrome\/|CriOS\//.test(ua) && !/Chromium/.test(ua)
        ? "Google Chrome"
        : /Firefox\/|FxiOS\//.test(ua)
          ? "Firefox"
          : /Safari\//.test(ua) && !/Chrome/.test(ua)
            ? "Safari"
            : null;
  const os = /iPhone|iPad|iPod/.test(ua)
    ? "iOS"
    : /Android/.test(ua)
      ? "Android"
      : /Windows/.test(ua)
        ? "Windows"
        : /Macintosh|Mac OS X/.test(ua)
          ? "macOS"
          : /Linux/.test(ua)
            ? "Linux"
            : null;
  if (browser && os) return `${browser} · ${os}`;
  if (browser || os) return browser || os;
  return ua;
}

export function ProfilePanel({
  initialName,
  initialPhone,
  email,
  providers,
  connectedProviders,
  connection,
  initialType = "PERSON",
  initialCompanyName = "",
  initialTaxId = "",
}: {
  initialName: string;
  initialPhone: string;
  email?: string | null;
  providers: { google: boolean; apple: boolean };
  connectedProviders: string[];
  connection?: string;
  initialType?: "PERSON" | "COMPANY";
  initialCompanyName?: string;
  initialTaxId?: string;
}) {
  const { tr, locale } = useLocale();
  const router = useRouter();
  const [fullName, setFullName] = useState(initialName);
  const [customerType, setCustomerType] = useState<"PERSON" | "COMPANY">(initialType);
  const [companyName, setCompanyName] = useState(initialCompanyName);
  const [taxId, setTaxId] = useState(initialTaxId);
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(true);
  const [sessionError, setSessionError] = useState("");
  const [sessionMessage, setSessionMessage] = useState("");
  const [revoking, setRevoking] = useState<string | null>(null);
  const [connecting, setConnecting] = useState<string | null>(null);
  const [connectionError, setConnectionError] = useState(false);
  const connectionMessages: Record<string, string> =
    locale === "tg"
      ? {
          linked: "Усули воридшавӣ пайваст шуд.",
          conflict: "Ин усули воридшавӣ ба ҳисоби дигар пайваст аст.",
          cancelled: "Пайвасткунӣ бекор шуд.",
          failed: "Пайваст кардан муяссар нашуд. Дубора кӯшиш кунед.",
        }
      : {
          linked: "Способ входа подключён.",
          conflict: "Этот способ входа уже связан с другим аккаунтом.",
          cancelled: "Подключение отменено.",
          failed: "Не удалось подключить способ входа. Попробуйте ещё раз.",
        };
  const load = useCallback(async () => {
    setSessionsLoading(true);
    setSessionError("");
    try {
      const response = await fetch("/api/auth/sessions");
      if (!response.ok) throw new Error(tr("Не удалось загрузить устройства."));
      const data = await response.json();
      setSessions(data.items);
    } catch {
      setSessionError("Не удалось загрузить устройства. Попробуйте ещё раз.");
    } finally {
      setSessionsLoading(false);
    }
  }, [tr]);
  useEffect(() => {
    void load();
  }, [load]);
  return (
    <div className={profile.layout}>
      <section className={profile.summary} aria-label={tr("Профиль")}>
        <div className={profile.avatar} aria-hidden="true">
          <UserRound size={26} />
        </div>
        <div className={profile.identity}>
          <h2>{initialName || email || initialPhone || tr("Профиль")}</h2>
          <p>{tr(initialType === "COMPANY" ? "Организация (ООО, ИП)" : "Частное лицо")}</p>
          {(initialPhone || email) && (
            <ul className={profile.contacts}>
              {initialPhone && (
                <li>
                  <Phone size={14} aria-hidden="true" /> {initialPhone}
                </li>
              )}
              {email && (
                <li>
                  <Mail size={14} aria-hidden="true" /> {email}
                </li>
              )}
            </ul>
          )}
        </div>
      </section>
      <div className={profile.columns}>
        <section className={`${styles.panel} ${profile.section}`}>
          <header className={profile.sectionHeading}>
            <UserRound size={20} aria-hidden="true" />
            <h2>{tr("Контактные данные")}</h2>
          </header>
          <form
            className={`stack-form ${profile.form}`}
            onSubmit={async (event) => {
              event.preventDefault();
              setSaving(true);
              setMessage("");
              try {
                const response = await fetch("/api/account/profile", {
                  method: "PATCH",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    fullName,
                    customerType,
                    companyName: customerType === "COMPANY" ? companyName : "",
                    taxId: customerType === "COMPANY" ? taxId : "",
                  }),
                });
                const result = await response.json();
                setMessage(
                  response.ok
                    ? tr(t("account.profileSaved"))
                    : (result.error?.message ?? tr(t("common.error"))),
                );
                if (response.ok) {
                  setFullName(result.fullName);
                  router.refresh();
                }
              } catch {
                setMessage(
                  "Не удалось сохранить данные. Проверьте соединение и повторите попытку.",
                );
              } finally {
                setSaving(false);
              }
            }}
          >
            <Field label={tr("Тип покупателя")}>
              <Select
                value={customerType}
                onChange={(event) =>
                  setCustomerType(event.target.value === "COMPANY" ? "COMPANY" : "PERSON")
                }
              >
                <option value="PERSON">{tr("Частное лицо")}</option>
                <option value="COMPANY">{tr("Организация (ООО, ИП)")}</option>
              </Select>
            </Field>
            <Field label={tr(t("auth.fullName"))}>
              <Input
                autoComplete="name"
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
                required
              />
            </Field>
            {customerType === "COMPANY" && (
              <>
                <Field label={tr("Название организации")}>
                  <Input
                    maxLength={160}
                    placeholder={tr("ООО или ИП")}
                    value={companyName}
                    onChange={(event) => setCompanyName(event.target.value)}
                  />
                </Field>
                <Field label={tr("ИНН / РМА")}>
                  <Input
                    maxLength={40}
                    placeholder={tr("Налоговый номер")}
                    value={taxId}
                    onChange={(event) => setTaxId(event.target.value)}
                  />
                </Field>
              </>
            )}
            <Button type="submit" loading={saving} disabled={saving}>
              {saving ? tr("Сохраняем…") : tr(t("account.saveProfile"))}
            </Button>
            {message && (
              <p className={styles.feedback} role="status">
                {message}
              </p>
            )}
          </form>
        </section>
        <section className={`${styles.panel} ${profile.section} ${profile.methods}`}>
          <header className={profile.sectionHeading}>
            <Mail size={20} aria-hidden="true" />
            <h2>{locale === "tg" ? "Усулҳои воридшавӣ" : "Способы входа"}</h2>
          </header>
          <ContactLink channel="email" initial={email ?? ""} />
          <ContactLink channel="sms" initial={initialPhone} />
          {(["google", "apple"] as const)
            .filter((provider) => providers[provider])
            .map((provider) => {
              const name = provider === "google" ? "Google" : "Apple";
              return connectedProviders.includes(provider) ? (
                <p key={provider} className={styles.hint}>
                  {locale === "tg" ? `${name} пайваст аст` : `${name} подключён`}
                </p>
              ) : (
              <div key={provider}>
                <Button
                  variant="secondary"
                  type="button"
                  loading={connecting === provider}
                  disabled={connecting !== null}
                  onClick={async () => {
                    setConnecting(provider);
                    setConnectionError(false);
                    try {
                      const response = await fetch(`/api/auth/oauth/${provider}`, { method: "POST" });
                      if (!response.ok) throw new Error();
                      const data = await response.json();
                      window.location.assign(data.authorizationUrl);
                    } catch {
                      setConnectionError(true);
                      setConnecting(null);
                    }
                  }}
                >
                  {locale === "tg" ? `Пайваст кардани ${name}` : `Подключить ${name}`}
                </Button>
              </div>
              );
            })}
          {connectionError ? (
            <p className={styles.feedback} role="status">{connectionMessages.failed}</p>
          ) : connection && Object.hasOwn(connectionMessages, connection) && (
            <p className={styles.feedback} role="status">
              {connectionMessages[connection]}
            </p>
          )}
        </section>
        <section className={`${styles.panel} ${profile.section}`}>
          <header className={profile.sectionHeading}>
            <ShieldCheck size={20} aria-hidden="true" />
            <h2>{tr("Устройства и безопасность")}</h2>
          </header>
          {sessionMessage && (
            <p className={styles.feedback} role="status">
              {sessionMessage}
            </p>
          )}
          {sessionsLoading ? (
            <p role="status" className={styles.hint}>
              {tr("Загружаем устройства…")}
            </p>
          ) : sessionError ? (
            <div role="alert">
              <p>{sessionError}</p>
              <Button variant="secondary" onClick={() => void load()}>
                {tr("Повторить")}
              </Button>
            </div>
          ) : sessions.length ? (
            <ul className={profile.sessions}>
              {sessions.map((session) => (
                <li key={session.id}>
                  <Monitor size={20} aria-hidden="true" />
                  <div>
                    <strong title={session.userAgent ?? undefined}>
                      {formatUserAgent(session.userAgent) || tr("Неизвестное устройство")}
                    </strong>
                    <span>
                      {tr("Вход:")} {formatDateTime(session.createdAt)}
                    </span>
                    <span>IP: {session.ip ?? tr("не определён")}</span>
                  </div>
                  <Button
                    variant="ghost"
                    disabled={revoking !== null}
                    onClick={async () => {
                      setRevoking(session.id);
                      setSessionError("");
                      setSessionMessage("");
                      try {
                        const response = await fetch(`/api/auth/sessions/${session.id}`, {
                          method: "DELETE",
                        });
                        if (!response.ok) throw new Error();
                        await load();
                        setSessionMessage(tr(t("account.revoked")));
                        router.refresh();
                      } catch {
                        setSessionError("Не удалось завершить сеанс. Попробуйте ещё раз.");
                      } finally {
                        setRevoking(null);
                      }
                    }}
                  >
                    {revoking === session.id ? tr("Завершаем…") : tr(t("account.revoke"))}
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.hint}>{tr("Активных сеансов нет.")}</p>
          )}
        </section>
      </div>
    </div>
  );
}
