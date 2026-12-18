"use client";
import { useLocale } from "@/i18n/provider";
import { Check, Plus, ShoppingCart } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import { Button, Toast } from "@/components/ui";
import { useInCart } from "./cart-membership";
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
  const inCart = useInCart(offerId);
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
      if (!iconOnly) {
        setMessage(tr("Товар добавлен в корзину"));
        flyToCart(source, button);
      }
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

  const checked = iconOnly && (inCart || added);
  const actionLabel = checked ? tr("Корзина") : disabled ? tr("Нет в наличии") : tr("В корзину");
  return (
    <>
      {iconOnly ? (
        <button
          type="button"
          onClick={checked ? () => router.push("/cart") : add}
          disabled={disabled || pending}
          data-added={checked || undefined}
          className="button button-primary cart-add-icon-btn"
          aria-label={actionLabel}
          title={actionLabel}
        >
          {checked ? <Check size={18} aria-hidden="true" /> : <Plus size={18} aria-hidden="true" />}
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
