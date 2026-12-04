"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useLocale } from "@/i18n/provider";
import styles from "./auth-experience.module.css";

type VerificationResult = { role?: string; requiresLogin?: boolean };
type Phase = "input" | "checking" | "error" | "success";

export function VerificationCodeInput({
  challengeId,
  recipient,
  passwords,
  disabled = false,
  onBusyChange,
  onRetry,
  destination,
}: {
  challengeId: string;
  recipient: string;
  passwords?: { password: string; passwordConfirmation: string };
  disabled?: boolean;
  onBusyChange: (busy: boolean) => void;
  onRetry?: (response: Response) => void;
  destination: (result: VerificationResult) => string;
}) {
  const { locale } = useLocale();
  const id = useId();
  const [code, setCode] = useState("");
  const [phase, setPhase] = useState<Phase>("input");
  const [error, setError] = useState<{ text: string; invalidCode: boolean } | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const request = useRef<AbortController | null>(null);
  const timeout = useRef<number | undefined>(undefined);
  const labels =
    locale === "tg"
      ? {
          title: "Рамзро ворид кунед",
          sent: "Фиристодем ба",
          checking: "Рамз санҷида мешавад",
          accepted: "Рамз тасдиқ шуд",
          invalid: "Рамз нодуруст аст ё муҳлаташ гузаштааст.",
          failed: "Рамз санҷида нашуд. Дубора кӯшиш кунед.",
        }
      : {
          title: "Введите код",
          sent: "Отправили на",
          checking: "Проверяем код",
          accepted: "Код подтверждён",
          invalid: "Код неверен или истёк.",
          failed: "Не удалось проверить код. Попробуйте ещё раз.",
        };

  useEffect(
    () => () => {
      request.current?.abort();
      window.clearTimeout(timeout.current);
    },
    [],
  );

  async function enter(value: string) {
    if (disabled || request.current) return;
    const digits = value.replace(/\D/g, "").slice(0, 6);
    setCode(digits);
    setError(null);
    if (digits.length !== 6) return;

    const controller = new AbortController();
    request.current = controller;
    setPhase("checking");
    onBusyChange(true);
    try {
      const response = await fetch("/api/auth/code/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ challengeId, code: digits, ...passwords }),
        signal: controller.signal,
      });
      const result = await response.json();
      if (controller.signal.aborted) return;
      if (!response.ok) {
        onRetry?.(response);
        const invalidCode = result.error?.code === "code_invalid";
        rejectCode(
          invalidCode ? labels.invalid : result.error?.message || labels.failed,
          invalidCode,
        );
        return;
      }
      const target = destination(result);
      setPhase("success");
      input.current?.blur();
      timeout.current = window.setTimeout(
        () => {
          window.location.assign(target);
        },
        window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 120 : 650,
      );
    } catch {
      if (!controller.signal.aborted) rejectCode(labels.failed, false);
    }
  }

  function rejectCode(text: string, invalidCode: boolean) {
    setPhase("error");
    setError({ text, invalidCode });
    timeout.current = window.setTimeout(
      () => {
        request.current = null;
        setCode("");
        setPhase("input");
        onBusyChange(false);
      },
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 220 : 700,
    );
  }

  const locked = disabled || phase !== "input";
  return (
    <section className={styles.otpStep} aria-labelledby={`${id}-title`} data-otp-state={phase}>
      <h1 id={`${id}-title`}>{labels.title}</h1>
      <p id={`${id}-recipient`} className={styles.otpRecipient}>
        {labels.sent} <bdi>{recipient}</bdi>
      </p>
      <div className={styles.otpControl}>
        <input
          ref={input}
          type="text"
          className={styles.otpInput}
          aria-labelledby={`${id}-title`}
          aria-describedby={`${id}-recipient`}
          aria-invalid={phase === "error"}
          autoFocus
          inputMode="numeric"
          autoComplete="one-time-code"
          autoCapitalize="none"
          spellCheck={false}
          value={code}
          readOnly={disabled && phase === "input"}
          onChange={(event) => void enter(event.target.value)}
          onPaste={(event) => {
            const value = event.clipboardData.getData("text");
            if (value.replace(/\D/g, "").length !== 6) return;
            event.preventDefault();
            void enter(value);
          }}
        />
        <div className={styles.otpCells} aria-hidden="true">
          {Array.from({ length: 6 }, (_, index) => (
            <span key={index} data-active={!locked && index === code.length}>
              {code[index] && <span key={code[index]}>{code[index]}</span>}
            </span>
          ))}
        </div>
        <svg
          className={styles.otpCheck}
          width="50"
          height="50"
          viewBox="0 0 50 50"
          aria-hidden="true"
        >
          <circle cx="25" cy="25" r="25" fill="currentColor" opacity=".13" />
          <path
            d="m15 25 7 7 14-15"
            pathLength="1"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      {error && (
        <p role="alert" className={error.invalidCode ? styles.otpLive : styles.otpNotice}>
          {error.text}
        </p>
      )}
      <p role="status" className={styles.otpLive}>
        {phase === "checking" ? labels.checking : phase === "success" ? labels.accepted : ""}
      </p>
    </section>
  );
}
