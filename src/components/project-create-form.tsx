"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "@/i18n/provider";

export function ProjectCreateForm() {
  const router = useRouter();
  const { tr } = useLocale();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const body = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/account/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error?.message ?? tr("Не удалось создать объект"));
      router.push(`/account/projects/${result.id}`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : tr("Не удалось создать объект"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="card stack-form" onSubmit={submit} aria-busy={busy}>
      <h2>{tr("Новый объект")}</h2>
      <label className="field">
        <span className="field-label">{tr("Название объекта")}</span>
        <input className="input" name="name" required minLength={2} maxLength={120} />
      </label>
      <label className="field">
        <span className="field-label">{tr("Адрес объекта")}</span>
        <input className="input" name="address" required minLength={3} maxLength={500} />
      </label>
      <label className="field">
        <span className="field-label">{tr("Бюджет в сомони (необязательно)")}</span>
        <input className="input" name="budget" inputMode="decimal" maxLength={24} />
      </label>
      {error && (
        <p className="form-alert" role="alert">
          {error}
        </p>
      )}
      <button className="button button-primary" disabled={busy}>
        {tr("Создать объект")}
      </button>
    </form>
  );
}
