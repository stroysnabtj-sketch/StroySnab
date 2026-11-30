"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, type FormEvent } from "react";
import { useLocale } from "@/i18n/provider";
import {
  MAX_CLAIM_PHOTO_BYTES,
  MAX_CLAIM_PHOTOS,
  MAX_CLAIM_TEXT_LENGTH,
} from "@/modules/orders/claim-status";
import styles from "./order-claims.module.css";

export function OrderClaimForm({
  orderId,
  items,
}: {
  orderId: string;
  items: Array<{ id: string; productName: string; sku: string }>;
}) {
  const { tr } = useLocale();
  const router = useRouter();
  const photoHintId = useId();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setError("");
    const form = new FormData(event.currentTarget);
    const photos = form
      .getAll("photos")
      .filter((file): file is File => file instanceof File && Boolean(file.name));
    if (photos.length > MAX_CLAIM_PHOTOS || photos.some((file) => file.size > MAX_CLAIM_PHOTO_BYTES)) {
      setError(tr("Можно приложить до 5 фотографий размером до 5 МБ каждая."));
      return;
    }
    if (!String(form.get("description") ?? "").trim()) {
      setError(tr("Опишите, что произошло с товаром."));
      return;
    }
    form.delete("photos");
    for (const photo of photos) form.append("photos", photo);
    setPending(true);
    try {
      const response = await fetch(`/api/orders/${orderId}/claims`, { method: "POST", body: form });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        setError(tr(data?.error?.message ?? "Не удалось отправить рекламацию. Попробуйте ещё раз."));
        setPending(false);
        return;
      }
      router.replace("/account/claims");
    } catch {
      setError(tr("Нет связи с сервером. Проверьте подключение и повторите попытку."));
      setPending(false);
    }
  }

  return (
    <form className={`${styles.card} ${styles.form}`} onSubmit={submit}>
      <label className="field">
        <span className="field-label">{tr("Позиция заказа")}</span>
        <select className="input" name="orderItemId" required defaultValue={items.length === 1 ? items[0].id : ""}>
          <option value="" disabled>{tr("Выберите товар")}</option>
          {items.map(({ id, productName, sku }) => (
            <option key={id} value={id}>{productName} · {sku}</option>
          ))}
        </select>
      </label>
      <label className="field">
        <span className="field-label">{tr("Описание замечания")}</span>
        <textarea
          className="input"
          name="description"
          rows={5}
          maxLength={MAX_CLAIM_TEXT_LENGTH}
          required
        />
      </label>
      <label className="field">
        <span className="field-label">{tr("Фотографии (по желанию)")}</span>
        <input
          className="input"
          type="file"
          name="photos"
          accept="image/jpeg,image/png,image/webp"
          multiple
          aria-describedby={photoHintId}
        />
        <small id={photoHintId} className="field-hint">
          {tr("До 5 фотографий JPEG, PNG или WebP, до 5 МБ каждая.")}
        </small>
      </label>
      {error && <p className="field-error" role="alert">{error}</p>}
      <div className={styles.actions}>
        <button className="button button-primary" disabled={pending} type="submit">
          {tr(pending ? "Отправляем…" : "Отправить рекламацию")}
        </button>
        <Link className="button button-secondary" href={`/orders/${orderId}`}>
          {tr("Вернуться к заказу")}
        </Link>
      </div>
    </form>
  );
}
