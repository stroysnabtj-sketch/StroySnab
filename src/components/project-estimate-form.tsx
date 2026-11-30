"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "@/i18n/provider";

const fields = [
  ["name", "Наименование", 300],
  ["sku", "Артикул", 80],
  ["quantity", "Количество", 16],
  ["unit", "Единица", 30],
  ["price", "Цена за единицу", 24],
] as const;
type Field = (typeof fields)[number][0];
type Draft = { filename: string; lines: Record<Field, string>[] };

export function ProjectEstimateForm({ id, available }: { id: string; available: number }) {
  const router = useRouter();
  const { tr } = useLocale();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const endpoint = `/api/account/projects/${id}/estimate`;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const request = draft
      ? {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(draft),
        }
      : { method: "POST", body: new FormData(form) };
    setBusy(true);
    setError("");
    setSaved(false);
    try {
      const response = await fetch(endpoint, request);
      const result = await response.json();
      if (!response.ok) throw new Error(result.error?.message ?? "Не удалось обработать смету");
      if (draft) {
        setDraft(null);
        setSaved(true);
        router.refresh();
      } else {
        setDraft(result);
      }
    } catch (cause) {
      setError(tr(cause instanceof Error ? cause.message : "Не удалось обработать смету"));
    } finally {
      setBusy(false);
    }
  }

  function update(index: number, field: Field, value: string) {
    setDraft(
      (current) =>
        current && {
          ...current,
          lines: current.lines.map((line, row) =>
            row === index ? { ...line, [field]: value } : line,
          ),
        },
    );
  }

  async function addToCart() {
    if (busy) return;
    setError("");
    setBusy(true);
    try {
      const response = await fetch(`${endpoint}/cart`, { method: "POST" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error?.message ?? "Не удалось добавить материалы");
      router.push(result.checkout);
    } catch (cause) {
      setError(tr(cause instanceof Error ? cause.message : "Не удалось добавить материалы"));
      setBusy(false);
    }
  }

  return (
    <form className="stack-form" onSubmit={submit} aria-busy={busy}>
      {draft ? (
        <>
          <p>
            {draft.filename} · {tr("Сверьте позиции и цены в сомони перед сохранением")}
          </p>
          <div style={{ overflowX: "auto" }}>
            <table className="data-table">
              <thead>
                <tr>
                  {fields.map(([key, title]) => (
                    <th key={key} scope="col">
                      {tr(title)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {draft.lines.map((line, index) => (
                  <tr key={index}>
                    {fields.map(([key, title, maxLength]) => (
                      <td key={key}>
                        <input
                          className="input"
                          aria-label={`${tr(title)} · ${index + 1}`}
                          required={key !== "sku"}
                          maxLength={maxLength}
                          inputMode={key === "price" || key === "quantity" ? "decimal" : "text"}
                          value={line[key]}
                          onChange={(event) => update(index, key, event.target.value)}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <label className="field">
          <span className="field-label">{tr("Файл сметы · XLSX, CSV или PDF")}</span>
          <input className="input" required type="file" name="file" accept=".xlsx,.csv,.pdf" />
          <span>
            {tr(
              "PDF передаётся выбранному провайдеру распознавания. Для таблиц нужны наименование, количество, единица и цена за единицу.",
            )}
          </span>
        </label>
      )}
      {error && (
        <p role="alert" className="form-alert">
          {error}
        </p>
      )}
      {saved && <p role="status">{tr("Смета сохранена")}</p>}
      <div>
        {!draft && available > 0 && (
          <button
            className="button button-secondary"
            type="button"
            disabled={busy}
            onClick={addToCart}
          >
            {tr("Добавить доступные в корзину")} ({available})
          </button>
        )}
        <button className="button button-primary" disabled={busy}>
          {tr(busy ? "Обработка…" : draft ? "Сохранить смету" : "Загрузить смету")}
        </button>
        {draft && (
          <button
            className="button button-secondary"
            type="button"
            disabled={busy}
            onClick={() => {
              setDraft(null);
              setError("");
            }}
          >
            {tr("Выбрать другой файл")}
          </button>
        )}
      </div>
    </form>
  );
}
