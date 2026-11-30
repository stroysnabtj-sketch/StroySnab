"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { adminRequest } from "./admin-ui";
import { MAX_CLAIM_TEXT_LENGTH } from "@/modules/orders/claim-status";
import styles from "./order-claims.module.css";

export function OrderClaimReview({ id, status }: { id: string; status: "OPEN" | "IN_REVIEW" }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = new FormData(event.currentTarget);
    setPending(true);
    setError("");
    try {
      await adminRequest(`/api/admin/claims/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          status === "OPEN"
            ? { status: "IN_REVIEW" }
            : { status: form.get("status"), resolutionNotes: form.get("resolutionNotes") },
        ),
      });
      router.refresh();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Не удалось сохранить результат.");
      setPending(false);
    }
  }

  return (
    <form className={`${styles.form} ${styles.resolution}`} onSubmit={submit}>
      {status === "IN_REVIEW" && (
        <>
          <label className="field">
            <span className="field-label">Решение</span>
            <select className="input" name="status" required defaultValue="">
              <option value="" disabled>Выберите решение</option>
              <option value="RESOLVED">Решена</option>
              <option value="REJECTED">Отклонена</option>
            </select>
          </label>
          <label className="field">
            <span className="field-label">Результат рассмотрения</span>
            <textarea className="input" name="resolutionNotes" required rows={3} maxLength={MAX_CLAIM_TEXT_LENGTH} />
            <small className="field-hint">Этот комментарий увидит покупатель.</small>
          </label>
        </>
      )}
      {error && <p className="field-error" role="alert">{error}</p>}
      <div className={styles.actions}>
        <button type="submit" className="button button-primary" disabled={pending}>
          {pending ? "Сохраняем…" : status === "OPEN" ? "Принять в работу" : "Сохранить решение"}
        </button>
      </div>
    </form>
  );
}
