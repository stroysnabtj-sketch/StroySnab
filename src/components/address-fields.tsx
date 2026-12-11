"use client";
import { useLocale } from "@/i18n/provider";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Check, MapPin, Plus, Trash2 } from "lucide-react";
import { AddressMap, type MapPoint } from "./address-map";
import { Select, Input, Field, Button } from "./ui";
import { showToast } from "./ui-toast";
import type { SavedAddress } from "@/modules/account/addresses";
import styles from "./address-fields.module.css";

export type AddressValue = { city: string; street: string; point: MapPoint | null };

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  const result = await response.json();
  if (!response.ok) throw new Error(result.error?.message || "Не удалось сохранить адрес");
  return result;
}

export function AddressFields({
  value,
  onChange,
  canSave = false,
  manage = false,
  requireStreet = true,
  children,
}: {
  value: AddressValue;
  onChange: (value: AddressValue) => void;
  canSave?: boolean;
  manage?: boolean;
  requireStreet?: boolean;
  children?: ReactNode;
}) {
  const { tr } = useLocale();
  const [items, setItems] = useState<SavedAddress[]>([]),
    [locating, setLocating] = useState(false),
    [lookupFailed, setLookupFailed] = useState(false),
    [manual, setManual] = useState(false),
    [selected, setSelected] = useState(""),
    [label, setLabel] = useState(tr("Адрес")),
    [primary, setPrimary] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState("");
  const manualId = useId();
  const current = useRef(value),
    change = useRef(onChange),
    shouldReverse = useRef(false);
  current.current = value;
  change.current = onChange;

  useEffect(() => {
    if (!canSave) return;
    let active = true;
    void api<{ items: SavedAddress[] }>("/api/account/addresses", { cache: "no-store" })
      .then((data) => {
        if (!active) return;
        setItems(data.items);
        const first = data.items.find((v) => v.isDefault) ?? (manage ? data.items[0] : undefined);
        if (first && !current.current.street) {
          setSelected(first.id);
          setLabel(first.label);
          setPrimary(first.isDefault);
          setManual(first.lat === null || first.lng === null);
          shouldReverse.current = first.lat !== null && first.lng !== null && !first.street;
          change.current({
            city: first.city,
            street: first.street,
            point:
              first.lat !== null && first.lng !== null ? { lat: first.lat, lng: first.lng } : null,
          });
        }
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [canSave, manage]);

  const latitude = value.point?.lat;
  const longitude = value.point?.lng;
  useEffect(() => {
    if (latitude === undefined || longitude === undefined) return;
    if (!shouldReverse.current && current.current.street) return;
    shouldReverse.current = false;
    const controller = new AbortController();
    const point = { lat: latitude, lng: longitude };
    const timer = setTimeout(() => {
      setLocating(true);
      setLookupFailed(false);
      void api<{ city: string; street: string }>(
        `/api/public/address/reverse?lat=${point.lat}&lng=${point.lng}`,
        { signal: controller.signal },
      )
        .then((address) => {
          if (
            !controller.signal.aborted &&
            current.current.point?.lat === point.lat &&
            current.current.point?.lng === point.lng
          ) {
            change.current({
              ...current.current,
              city: address.city || current.current.city,
              street: address.street || current.current.street,
            });
          }
        })
        .catch(() => {
          if (!controller.signal.aborted) setLookupFailed(true);
        })
        .finally(() => {
          if (!controller.signal.aborted) setLocating(false);
        });
    }, 700);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [latitude, longitude]);

  function choose(id: string) {
    setSelected(id);
    setMessage("");
    setError("");
    const item = items.find((v) => v.id === id);
    if (item) {
      setLabel(item.label);
      setPrimary(item.isDefault);
      setManual(item.lat === null || item.lng === null);
      shouldReverse.current = item.lat !== null && item.lng !== null && !item.street;
      onChange({
        city: item.city,
        street: item.street,
        point: item.lat !== null && item.lng !== null ? { lat: item.lat, lng: item.lng } : null,
      });
    } else {
      setLabel(tr("Адрес"));
      setPrimary(false);
      setManual(false);
      shouldReverse.current = false;
      onChange({ city: "", street: "", point: null });
    }
  }

  async function save() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const saved = await api<{ id: string }>("/api/account/addresses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(manage && selected ? { id: selected } : {}),
          label,
          ...(manage && primary ? { isDefault: true } : {}),
          city: value.city,
          street: value.street,
          ...(value.point ?? {}),
        }),
      });
      const refreshed = (await api<{ items: SavedAddress[] }>("/api/account/addresses")).items;
      setItems(refreshed);
      setPrimary(refreshed.find((item) => item.id === saved.id)?.isDefault ?? false);
      setSelected(saved.id);
      const okMsg = tr("Адрес сохранён");
      setMessage(okMsg);
      showToast(okMsg);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!selected) return;
    setBusy(true);
    setError("");
    try {
      await api("/api/account/addresses", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: selected }),
      });
      setItems((await api<{ items: SavedAddress[] }>("/api/account/addresses")).items);
      choose("");
      const removedMsg = tr("Адрес удалён");
      setMessage(removedMsg);
      showToast(removedMsg);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const saveControls = (
    <div className={styles.save}>
      <Field label={tr("Название адреса (Дом, Объект, Склад)")}>
        <Input
          maxLength={60}
          placeholder={tr("Например: Объект Душанбе")}
          value={label}
          onChange={(e) => setLabel(e.target.value)}
        />
      </Field>
      <div className={styles.saveActions}>
        <Button
          type="button"
          variant={manage ? "primary" : "secondary"}
          disabled={
            busy ||
            (!value.point && (value.street.trim().length < 5 || value.city.trim().length < 2)) ||
            !label.trim()
          }
          onClick={() => void save()}
        >
          <Check size={16} aria-hidden="true" />
          <span>
            {busy
              ? tr("Сохраняем…")
              : manage && selected
                ? tr("Сохранить изменения")
                : tr("Сохранить адрес")}
          </span>
        </Button>
        {manage && selected && (
          <Button type="button" variant="ghost" disabled={busy} onClick={() => void remove()}>
            <Trash2 size={15} aria-hidden="true" />
            <span>{tr("Удалить")}</span>
          </Button>
        )}
      </div>
    </div>
  );

  return (
    <div className={styles.fields}>
      {canSave && manage && (
        <div className={styles.savedCardsSection}>
          <div className={styles.savedCardsHead}>
            <strong>{tr("Мои адреса")}</strong>
            <span>
              {items.length > 0
                ? `${items.length} ${tr("в адресной книге")}`
                : tr("Добавьте адрес объекта или дома")}
            </span>
          </div>
          <div className={styles.addressCardsGrid} role="group" aria-label={tr("Сохранённые адреса")}>
            {items.map((item) => {
              const isSelected = selected === item.id;
              const subtitle =
                [item.city, item.street].filter(Boolean).join(", ") || tr("Точка на карте");
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={isSelected}
                  disabled={busy}
                  className={`${styles.addressCardBtn} ${isSelected ? styles.addressCardActive : ""}`}
                  onClick={() => choose(item.id)}
                >
                  <span className={styles.addressCardIcon} aria-hidden="true">
                    <MapPin size={18} />
                  </span>
                  <span className={styles.addressCardBody}>
                    <span className={styles.addressCardTitleRow}>
                      <strong>{item.label}</strong>
                      {item.isDefault && (
                        <em className={styles.addressPrimaryPill}>{tr("Основной")}</em>
                      )}
                    </span>
                    <small>{subtitle}</small>
                  </span>
                </button>
              );
            })}
            <button
              type="button"
              disabled={busy}
              className={`${styles.addressCardBtn} ${styles.addressCardNew} ${selected === "" ? styles.addressCardActive : ""}`}
              aria-pressed={selected === ""}
              onClick={() => choose("")}
            >
              <span className={styles.addressCardIcon} aria-hidden="true">
                <Plus size={18} />
              </span>
              <span className={styles.addressCardBody}>
                <strong>{tr("Новый адрес")}</strong>
                <small>{tr("Выбрать точку на карте или ввести вручную")}</small>
              </span>
            </button>
          </div>
        </div>
      )}

      {canSave && !manage && items.length > 0 && (
        <Field label={tr("Сохранённые адреса")}>
          <Select
            aria-label={tr("Сохранённые адреса")}
            value={selected}
            onChange={(e) => choose(e.target.value)}
            disabled={busy}
          >
            <option value="">{tr("Новый адрес")}</option>
            {items.map((item) => (
              <option value={item.id} key={item.id}>
                {tr(item.label)} · {item.street || tr("Точка на карте")}
              </option>
            ))}
          </Select>
        </Field>
      )}

      {!manual && (
        <div className={styles.mapFrame}>
          <AddressMap
            value={value.point}
            onChange={(point) => {
              if (!manage) setSelected("");
              shouldReverse.current = true;
              onChange({ city: value.city, street: value.street, point });
            }}
          />
        </div>
      )}

      {!manual && value.point && (
        <p role="status" className={styles.pointBanner}>
          <MapPin size={16} aria-hidden="true" />
          <span>
            {locating
              ? tr("Определяем адрес…")
              : lookupFailed
                ? tr("Точка выбрана. Адрес можно уточнить вручную.")
                : [value.city, value.street].filter(Boolean).join(", ") || tr("Точка выбрана")}
          </span>
        </p>
      )}

      <div className={styles.modeToolbar}>
        <Button
          type="button"
          variant="secondary"
          className={styles.modeButton}
          aria-expanded={manual}
          aria-controls={manualId}
          onClick={() => {
            setManual(!manual);
            setError("");
          }}
        >
          {manual ? tr("Выбрать на карте") : tr("Указать адрес вручную")}
        </Button>

        {manage && (
          <label className={styles.primaryToggle}>
            <input
              type="checkbox"
              checked={primary}
              onChange={(e) => setPrimary(e.target.checked)}
            />
            <span>{tr("Сделать основным адресом")}</span>
          </label>
        )}
      </div>

      <div id={manualId} hidden={!manual} className={manual ? styles.two : undefined}>
        {manual && (
          <>
            <Field label={tr("Город или район")}>
              <Input
                required={requireStreet}
                minLength={requireStreet ? 2 : undefined}
                maxLength={100}
                autoComplete="address-level2"
                placeholder={tr("Душанбе")}
                value={value.city}
                onChange={(e) => {
                  if (!manage) setSelected("");
                  onChange({ ...value, city: e.target.value });
                }}
              />
            </Field>
            <Field label={tr("Адрес доставки")}>
              <Input
                required={requireStreet}
                minLength={requireStreet ? 5 : undefined}
                maxLength={500}
                autoComplete="street-address"
                placeholder={tr("Улица, дом или ориентир")}
                value={value.street}
                onChange={(e) => {
                  if (!manage) setSelected("");
                  onChange({ ...value, street: e.target.value });
                }}
              />
            </Field>
            {value.point && (
              <p role="status" className={styles.pointBanner} style={{ gridColumn: "1 / -1", margin: 0 }}>
                <MapPin size={16} aria-hidden="true" />
                <span>
                  {tr("Точка на карте сохранена")}: {value.point.lat.toFixed(5)},{" "}
                  {value.point.lng.toFixed(5)}{" "}
                  <button
                    type="button"
                    className="inline-link"
                    style={{ border: 0, background: "transparent", padding: 0 }}
                    onClick={() => onChange({ ...value, point: null })}
                  >
                    ({tr("Сбросить точку")})
                  </button>
                </span>
              </p>
            )}
          </>
        )}
      </div>

      {children}

      {canSave &&
        (manage ? (
          saveControls
        ) : (
          <details className={styles.optionalSave}>
            <summary>{tr("Сохранить этот адрес в профиль")}</summary>
            {saveControls}
          </details>
        ))}

      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      {message && (
        <p className={styles.message} role="status">
          {message}
        </p>
      )}
    </div>
  );
}

export function AddressBook() {
  const [value, setValue] = useState<AddressValue>({ city: "", street: "", point: null });
  return <AddressFields value={value} onChange={setValue} canSave manage />;
}
