"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Field, Input } from "@/components/ui";
import { useLocale } from "@/i18n/provider";
import styles from "@/components/account.module.css";

export function ContactLink({ channel, initial }: { channel: "email" | "sms"; initial: string }) {
  const { locale } = useLocale();
  const router = useRouter();
  const [identifier, setIdentifier] = useState(initial);
  const [challengeId, setChallengeId] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const email = channel === "email";
  const label = email
    ? locale === "tg"
      ? "Почтаи электронӣ"
      : "Электронная почта"
    : locale === "tg"
      ? "Рақами телефон"
      : "Номер телефона";
  const labels =
    locale === "tg"
      ? {
          send: "Фиристодани рамз",
          verify: "Тасдиқ",
          edit: "Иваз кардани тамос",
          sent: "Рамз фиристода шуд",
          linked: "Тамос тасдиқ шуд",
          code: "Рамзи тасдиқ",
          error: "Амал иҷро нашуд. Дубора кӯшиш кунед.",
        }
      : {
          send: "Отправить код",
          verify: "Подтвердить",
          edit: "Изменить контакт",
          sent: "Код отправлен",
          linked: "Контакт подтверждён",
          code: "Код подтверждения",
          error: "Не удалось выполнить действие. Попробуйте ещё раз.",
        };

  return (
    <form
      className="stack-form"
      onSubmit={async (event) => {
        event.preventDefault();
        setBusy(true);
        setMessage("");
        try {
          const response = await fetch("/api/account/contacts", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(
              challengeId
                ? { action: "verify", challengeId, code }
                : { action: "send", channel, identifier },
            ),
          });
          if (!response.ok) {
            const data = await response.json();
            setMessage(data.error?.message ?? labels.error);
          } else if (challengeId) {
            setChallengeId("");
            setCode("");
            setMessage(labels.linked);
            router.refresh();
          } else {
            setChallengeId((await response.json()).challengeId);
            setMessage(labels.sent);
          }
        } catch {
          setMessage(labels.error);
        } finally {
          setBusy(false);
        }
      }}
    >
      <Field label={label}>
        <Input
          type={email ? "email" : "tel"}
          autoComplete={email ? "email" : "tel"}
          placeholder={email ? undefined : "+992"}
          value={identifier}
          onChange={(event) => setIdentifier(event.target.value)}
          readOnly={Boolean(challengeId)}
          required
        />
      </Field>
      {challengeId && (
        <Field label={labels.code}>
          <Input
            autoComplete="one-time-code"
            inputMode="numeric"
            pattern="[0-9]{6}"
            maxLength={6}
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))}
            required
          />
        </Field>
      )}
      <div>
        <Button variant="secondary" type="submit" loading={busy} disabled={busy}>
          {challengeId ? labels.verify : labels.send}
        </Button>
        {challengeId && (
          <Button
            variant="ghost"
            type="button"
            disabled={busy}
            onClick={() => {
              setChallengeId("");
              setCode("");
              setMessage("");
            }}
          >
            {labels.edit}
          </Button>
        )}
      </div>
      {message && (
        <p className={styles.feedback} role="status">
          {message}
        </p>
      )}
    </form>
  );
}
