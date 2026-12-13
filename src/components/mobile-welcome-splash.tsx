"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import welcome1 from "../../public/images/modern/welcome-site.webp";
import welcome2 from "../../public/images/modern/welcome-tools.webp";
import welcome3 from "../../public/images/modern/welcome-delivery.webp";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { useLocale } from "@/i18n/provider";

const WELCOME_STORAGE_KEY = "stroysnab_welcome_seen_v1";

const SLIDES = [
  {
    image: welcome1,
    title: "Всё для стройки.\nВ одном месте.",
    subtitle: "Материалы и инструмент от проверенных поставщиков по всему Таджикистану.",
  },
  {
    image: welcome2,
    title: "Профессиональный\nинструмент.",
    subtitle: "Официальный каталог, сухие смеси и расходники с актуальными ценами.",
  },
  {
    image: welcome3,
    title: "Доставка прямо\nна объект.",
    subtitle: "Единый заказ, подбор транспорта и расчёт по вашему списку материалов.",
  },
];

export function MobileWelcomeSplash() {
  const pathname = usePathname() ?? "/";
  const { tr } = useLocale();
  const reduced = useReducedMotion();
  const [visible, setVisible] = useState(false);
  const [index, setIndex] = useState(0);
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    if (
      pathname.startsWith("/admin") ||
      pathname.startsWith("/seller") ||
      pathname.startsWith("/auth")
    ) {
      return;
    }
    const isMobile = window.matchMedia("(max-width: 760px)").matches;
    if (!isMobile) return;
    try {
      if (window.localStorage.getItem(WELCOME_STORAGE_KEY) !== "1") {
        setVisible(true);
      }
    } catch {
      /* ignore storage errors */
    }
  }, [pathname]);

  function closeSplash() {
    try {
      window.localStorage.setItem(WELCOME_STORAGE_KEY, "1");
    } catch {
      /* ignore */
    }
    setVisible(false);
  }

  function nextSlide() {
    if (index < SLIDES.length - 1) setIndex((i) => i + 1);
    else closeSplash();
  }

  const current = SLIDES[index] ?? SLIDES[0];

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          className="mobile-welcome-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="StroySnab.tj"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduced ? 0.1 : 0.28, ease: [0.22, 1, 0.36, 1] }}
          onTouchStart={(e) => {
            touchStartX.current = e.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(e) => {
            if (touchStartX.current === null) return;
            const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
            const delta = endX - touchStartX.current;
            touchStartX.current = null;
            if (delta < -45 && index < SLIDES.length - 1) setIndex((i) => i + 1);
            else if (delta > 45 && index > 0) setIndex((i) => i - 1);
          }}
        >
          <AnimatePresence mode="wait">
            <motion.div
              key={current.image.src}
              className="mobile-welcome-bg"
              initial={reduced ? { opacity: 1 } : { opacity: 0.4, scale: 1.04 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={reduced ? { opacity: 1 } : { opacity: 0.4 }}
              transition={{ duration: reduced ? 0.1 : 0.35, ease: [0.22, 1, 0.36, 1] }}
            >
              <Image
                src={current.image}
                placeholder="blur"
                alt=""
                fill
                priority
                sizes="100vw"
                className="mobile-welcome-photo"
              />
            </motion.div>
          </AnimatePresence>
          <div className="mobile-welcome-scrim" aria-hidden="true" />

          <div className="mobile-welcome-top">
            <div className="mobile-welcome-brand">
              <BrandMark light />
            </div>
            <button type="button" className="mobile-welcome-skip" onClick={closeSplash}>
              {tr("Пропустить")}
            </button>
          </div>

          <div className="mobile-welcome-bottom">
            <AnimatePresence mode="wait">
              <motion.div
                key={index}
                className="mobile-welcome-copy"
                initial={reduced ? false : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduced ? { opacity: 0 } : { opacity: 0, y: -8 }}
                transition={{ duration: reduced ? 0.1 : 0.24, ease: [0.22, 1, 0.36, 1] }}
              >
                <h1>
                  {tr(current.title)
                    .split("\n")
                    .map((line, lineIdx) => (
                      <span key={lineIdx}>{line}</span>
                    ))}
                </h1>
                <p>{tr(current.subtitle)}</p>
              </motion.div>
            </AnimatePresence>

            <button type="button" className="mobile-welcome-cta" onClick={nextSlide}>
              <span>{tr(index < SLIDES.length - 1 ? "Далее" : "Начать покупки")}</span>
              <ArrowRight size={18} aria-hidden="true" />
            </button>

            <div className="mobile-welcome-dots" role="tablist" aria-label={tr("Слайды")}>
              {SLIDES.map((slide, dotIdx) => (
                <button
                  key={slide.image.src}
                  type="button"
                  role="tab"
                  aria-selected={dotIdx === index}
                  aria-label={`${dotIdx + 1}`}
                  className={dotIdx === index ? "is-active" : undefined}
                  onClick={() => setIndex(dotIdx)}
                />
              ))}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
