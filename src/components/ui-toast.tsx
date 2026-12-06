"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { CheckCircle2 } from "lucide-react";
import { useLocale } from "@/i18n/provider";

export type ToastPayload = {
  message: string;
  action?: { label: string; href: string };
};

const TOAST_EVENT = "stroysnab:toast";

export function showToast(message: string, action?: { label: string; href: string }) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<ToastPayload>(TOAST_EVENT, { detail: { message, action } }));
}

export function ToastHost() {
  const { tr } = useLocale();
  const reduced = useReducedMotion();
  const [toast, setToast] = useState<(ToastPayload & { id: number }) | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seqRef = useRef(0);

  useEffect(() => {
    const clearTimer = () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };

    const onToast = (event: Event) => {
      const detail = (event as CustomEvent<ToastPayload>).detail;
      if (!detail?.message) return;
      clearTimer();
      seqRef.current += 1;
      setToast({ id: seqRef.current, message: detail.message, action: detail.action });
      timerRef.current = setTimeout(() => {
        setToast(null);
        timerRef.current = null;
      }, 2600);
    };

    window.addEventListener(TOAST_EVENT, onToast);
    return () => {
      clearTimer();
      window.removeEventListener(TOAST_EVENT, onToast);
    };
  }, []);

  return (
    <div className="ui-toast-wrap" aria-live="polite" aria-atomic="true">
      <AnimatePresence mode="wait">
        {toast && (
          <motion.div
            key={toast.id}
            role="status"
            className="ui-toast"
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.96 }}
            transition={{ duration: reduced ? 0.1 : 0.2, ease: [0.16, 1, 0.3, 1] }}
          >
            <CheckCircle2 size={16} aria-hidden="true" className="ui-toast-icon" />
            <span className="ui-toast-text">{tr(toast.message)}</span>
            {toast.action && (
              <Link
                href={toast.action.href}
                className="ui-toast-action"
                onClick={() => setToast(null)}
              >
                {tr(toast.action.label)}
              </Link>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
