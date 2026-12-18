import { useSyncExternalStore } from "react";

let offers = new Set<string>();
const listeners = new Set<() => void>();

export function syncCart(ids: string[]) {
  offers = new Set(ids);
  listeners.forEach(notify => notify());
}

function subscribe(notify: () => void) {
  listeners.add(notify);
  return () => { listeners.delete(notify); };
}

export function useInCart(id: string) {
  return useSyncExternalStore(subscribe, () => offers.has(id), () => false);
}
