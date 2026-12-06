"use client";

import { useSyncExternalStore } from "react";
import { showToast } from "./ui-toast";

const FAVORITES_KEY = "kh_favorites";
const COMPARE_KEY = "kh_compare";
const RECENT_KEY = "kh_recent";

const MAX_FAVORITES = 100;
const MAX_COMPARE = 4;
const MAX_RECENT = 12;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMPTY_LIST: string[] = [];

const cache = new Map<string, { raw: string | null; list: string[] }>();
const listeners = new Set<() => void>();

function notify() {
  for (const listener of listeners) listener();
}

function subscribe(callback: () => void): () => void {
  listeners.add(callback);
  if (typeof window === "undefined") {
    return () => {
      listeners.delete(callback);
    };
  }
  const onStorage = (event: StorageEvent) => {
    if (
      !event.key ||
      event.key === FAVORITES_KEY ||
      event.key === COMPARE_KEY ||
      event.key === RECENT_KEY
    ) {
      notify();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(callback);
    window.removeEventListener("storage", onStorage);
  };
}

function readIds(key: string, limit: number): string[] {
  if (typeof window === "undefined") return EMPTY_LIST;
  try {
    const raw = window.localStorage.getItem(key);
    const cached = cache.get(key);
    if (cached && cached.raw === raw) return cached.list;
    if (!raw) {
      cache.set(key, { raw: null, list: EMPTY_LIST });
      return EMPTY_LIST;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      cache.set(key, { raw, list: EMPTY_LIST });
      return EMPTY_LIST;
    }
    const list = [
      ...new Set(
        parsed.filter((item): item is string => typeof item === "string" && UUID_RE.test(item)),
      ),
    ].slice(0, limit);
    cache.set(key, { raw, list });
    return list;
  } catch {
    return EMPTY_LIST;
  }
}

function writeIds(key: string, next: string[], limit: number) {
  if (typeof window === "undefined") return;
  const normalized = [...new Set(next.filter((id) => UUID_RE.test(id)))].slice(0, limit);
  try {
    const raw = normalized.length ? JSON.stringify(normalized) : null;
    if (raw) window.localStorage.setItem(key, raw);
    else window.localStorage.removeItem(key);
    cache.set(key, { raw, list: normalized.length ? normalized : EMPTY_LIST });
  } catch {
    // Ignore storage quota errors
  }
  notify();
}

export function useFavoriteIds(): string[] {
  return useSyncExternalStore(
    subscribe,
    () => readIds(FAVORITES_KEY, MAX_FAVORITES),
    () => EMPTY_LIST,
  );
}

export function toggleFavorite(productId: string): boolean {
  const current = readIds(FAVORITES_KEY, MAX_FAVORITES);
  const exists = current.includes(productId);
  const next = exists ? current.filter((id) => id !== productId) : [productId, ...current];
  writeIds(FAVORITES_KEY, next, MAX_FAVORITES);
  showToast(
    !exists ? "Добавлено в избранное" : "Убрано из избранного",
    !exists ? { label: "Открыть", href: "/favorites" } : undefined,
  );
  return !exists;
}

export function clearFavorites() {
  writeIds(FAVORITES_KEY, [], MAX_FAVORITES);
}

export function useCompareIds(): string[] {
  return useSyncExternalStore(
    subscribe,
    () => readIds(COMPARE_KEY, MAX_COMPARE),
    () => EMPTY_LIST,
  );
}

export function toggleCompare(productId: string): { added: boolean; full: boolean } {
  const current = readIds(COMPARE_KEY, MAX_COMPARE);
  if (current.includes(productId)) {
    writeIds(
      COMPARE_KEY,
      current.filter((id) => id !== productId),
      MAX_COMPARE,
    );
    showToast("Убрано из сравнения");
    return { added: false, full: false };
  }
  if (current.length >= MAX_COMPARE) {
    showToast("В сравнении максимум 4 товара", { label: "Открыть", href: "/compare" });
    return { added: false, full: true };
  }
  writeIds(COMPARE_KEY, [...current, productId], MAX_COMPARE);
  showToast("Добавлено в сравнение", { label: "Открыть", href: "/compare" });
  return { added: true, full: false };
}

export function removeFromCompare(productId: string) {
  const current = readIds(COMPARE_KEY, MAX_COMPARE);
  writeIds(
    COMPARE_KEY,
    current.filter((id) => id !== productId),
    MAX_COMPARE,
  );
}

export function clearCompare() {
  writeIds(COMPARE_KEY, [], MAX_COMPARE);
}

export function useRecentIds(): string[] {
  return useSyncExternalStore(
    subscribe,
    () => readIds(RECENT_KEY, MAX_RECENT),
    () => EMPTY_LIST,
  );
}

export function recordRecentlyViewed(productId: string) {
  if (!UUID_RE.test(productId)) return;
  const current = readIds(RECENT_KEY, MAX_RECENT);
  if (current[0] === productId) return;
  writeIds(RECENT_KEY, [productId, ...current.filter((id) => id !== productId)], MAX_RECENT);
}
