"use client";
import { useLocale } from "@/i18n/provider";
import { Check, Minus, Plus, ShoppingCart } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import { Button, Toast } from "@/components/ui";
import { flyToCart } from "./cart-flight";

export function AddToCartButton({
  offerId,
  minOrderQty = "1",
  disabled = false,
  compact = false,
  iconOnly = false,
}: {
  offerId: string;
  minOrderQty?: string;
  disabled?: boolean;
  compact?: boolean;
  iconOnly?: boolean;
}) {
  const { tr } = useLocale();
  const [line, setLine] = useState<{ id: string; qty: string } | null>(null);
  useEffect(() => {
    if (!iconOnly) return;
    const reset = (event: Event) => {
      if (event instanceof CustomEvent && event.detail?.offerId) {
        if (event.detail.offerId === offerId) setLine(event.detail.item);
      } else setLine(null);
    };
    window.addEventListener("cartUpdated", reset);
    window.addEventListener("pageshow", reset);
    return () => {
      window.removeEventListener("cartUpdated", reset);
      window.removeEventListener("pageshow", reset);
    };
  }, [offerId, iconOnly]);
  async function decrease() {
    if (!line || submitting.current) return;
    submitting.current = true;
    setPending(true);
    setError("");
    const qty = Math.round((Number(line.qty) - Number(minOrderQty)) * 1000) / 1000;
    const remove = qty <= 0;
    const nextQty = String(Math.max(qty, Number(minOrderQty)));
    try {
      const response = await fetch("/api/public/cart/items/" + line.id, {
        method: remove ? "DELETE" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: remove ? undefined : JSON.stringify({ qty: nextQty }),
      });
      if (!response.ok) throw new Error();
      const item = remove ? null : { ...line, qty: nextQty };
      window.dispatchEvent(new CustomEvent("cartUpdated", { detail: { offerId, item } }));
      router.refresh();
    } catch {
      setError(tr("Не удалось изменить количество"));
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }
  const [pending, setPending] = useState(false);
  const [added, setAdded] = useState(false);
  const submitting = useRef(false);
  const addedTimer = useRef<number | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const router = useRouter();

  useEffect(() => {
    return () => {
      if (addedTimer.current) window.clearTimeout(addedTimer.current);
    };
  }, []);

  async function add(event: MouseEvent<HTMLButtonElement>) {
    if (submitting.current) return;
    submitting.current = true;
    const button = event.currentTarget;
    const source =
      button.closest<HTMLElement>(".product-card, .compare-product-head, .product-detail") ??
      button;
    setPending(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/public/cart/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ offerId, qty: minOrderQty }),
      });
      const data = (await response.json().catch(() => null)) as {
        item?: { id: string; qty: string };
        error?: { message?: string };
      } | null;
      if (!response.ok) {
        setError(data?.error?.message ?? tr("Не удалось добавить товар. Попробуйте ещё раз."));
        return;
      }
      setAdded(true);
      if (addedTimer.current) window.clearTimeout(addedTimer.current);
      addedTimer.current = window.setTimeout(() => setAdded(false), 900);
      setMessage(tr("Товар добавлен в корзину"));
      flyToCart(source, button);
      window.dispatchEvent(
        new CustomEvent("cartUpdated", { detail: { offerId, item: data?.item ?? null } }),
      );
      router.refresh();
    } catch {
      setError(tr("Нет связи с сервером. Проверьте подключение и повторите попытку."));
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }

  const actionLabel = disabled ? tr("Нет в наличии") : tr("В корзину");
  return (
    <>
      {iconOnly && line ? (
        <div className="card-stepper">
          <button
            type="button"
            disabled={disabled || pending}
            onClick={decrease}
            aria-label={tr("Уменьшить количество")}
          >
            <Minus size={16} />
          </button>
          <span aria-live="polite">{Number(line.qty)}</span>
          <button
            type="button"
            disabled={disabled || pending}
            onClick={add}
            aria-label={tr("Увеличить количество")}
          >
            <Plus size={16} />
          </button>
        </div>
      ) : iconOnly ? (
        <button
          type="button"
          onClick={add}
          disabled={disabled || pending}
          data-added={added || undefined}
          className="button button-primary cart-add-icon-btn"
          aria-label={actionLabel}
          title={actionLabel}
        >
          {added ? <Check size={18} aria-hidden="true" /> : <Plus size={18} aria-hidden="true" />}
        </button>
      ) : (
        <Button
          variant="primary"
          onClick={add}
          loading={pending}
          disabled={disabled}
          className={compact ? "cart-add-compact" : ""}
          aria-label={actionLabel}
        >
          {added ? (
            <Check size={16} aria-hidden="true" />
          ) : (
            <ShoppingCart size={16} aria-hidden="true" />
          )}
          {added ? tr("Добавлено") : actionLabel}
        </Button>
      )}
      {message && <Toast text={message} onClose={() => setMessage("")} />}
      {error && <Toast text={error} tone="error" onClose={() => setError("")} />}
    </>
  );
}
