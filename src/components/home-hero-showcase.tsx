"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Drill, Layers, Wrench } from "lucide-react";
import { useLocale } from "@/i18n/provider";
import { formatTJS } from "@/modules/system/money";
import { AddToCartButton } from "./add-to-cart-button";
import { ProductArt, getArtVariant } from "./product-art";

export type HeroShowcaseSlide = {
  id: string;
  kind: "sale" | "new" | "ad" | "featured";
  slogan: string;
  lead: string;
  name: string;
  categoryName: string;
  categorySlug: string | null;
  brand: string | null;
  priceDirams: string | null;
  unit: string;
  href: string;
  ctaLabel: string;
  imageUrl: string | null;
  offerId: string | null;
  minOrderQty: string;
};

const AUTOPLAY_MS = 5200;

export function HomeHeroShowcase({ slides }: { slides: HeroShowcaseSlide[] }) {
  const { tr } = useLocale();
  const reduced = useReducedMotion();
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);

  const count = slides.length;
  const safeIndex = count > 0 ? active % count : 0;
  const current = slides[safeIndex];

  useEffect(() => {
    if (count <= 1 || paused || reduced) return;
    const timer = window.setInterval(() => {
      setActive((prev) => (prev + 1) % count);
    }, AUTOPLAY_MS);
    return () => window.clearInterval(timer);
  }, [count, paused, reduced, safeIndex]);

  if (!current) return null;

  const translatedName = tr(current.name);
  const sloganLines = tr(current.slogan)
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  const priceLabel = current.priceDirams ? formatTJS(current.priceDirams) : null;

  return (
    <div
      className="store-hero hero-kicks-root"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
      {/* Left Column: Large Bold Rotating Editorial Slogans */}
      <div className="store-hero-copy">
        <div className="hero-copy-stage">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={current.id}
              className="hero-copy-animated"
              initial={reduced ? { opacity: 1 } : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, y: -10 }}
              transition={{ duration: reduced ? 0.08 : 0.34, ease: [0.22, 1, 0.36, 1] }}
            >
              <h1 className="hero-product-headline">
                {sloganLines.map((line, idx) => (
                  <span
                    key={idx}
                    className={
                      idx === sloganLines.length - 1 && sloganLines.length > 1
                        ? "hero-headline-accent"
                        : "hero-headline-main"
                    }
                  >
                    {line}
                  </span>
                ))}
              </h1>

              <p className="hero-product-lead">{tr(current.lead)}</p>

              <div className="hero-banner-actions">
                <Link
                  href={current.href}
                  className="button button-primary hero-shop-button"
                >
                  <span>{tr(current.ctaLabel)}</span>
                  <ArrowRight size={17} aria-hidden="true" />
                </Link>
                {current.offerId ? (
                  <div className="hero-quick-cart" data-hero-source={current.id}>
                    <AddToCartButton
                      offerId={current.offerId}
                      minOrderQty={current.minOrderQty}
                      compact
                    />
                  </div>
                ) : (
                  <Link href="/catalog" className="button hero-quote-button">
                    {tr("Весь каталог")}
                  </Link>
                )}
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Minimal mobile dots (no numbers) */}
        {count > 1 && (
          <div className="hero-mobile-dots" role="tablist" aria-label={tr("Новинки и акции")}>
            {slides.map((slide, idx) => (
              <button
                key={slide.id}
                type="button"
                role="tab"
                aria-selected={idx === safeIndex}
                aria-label={tr(slide.name)}
                className={idx === safeIndex ? "is-active" : ""}
                onClick={() => setActive(idx)}
              />
            ))}
          </div>
        )}

        <div className="hero-proof-bar">
          <div className="hero-proof-stack" aria-hidden="true">
            <span className="hero-proof-badge">
              <Drill size={15} />
            </span>
            <span className="hero-proof-badge">
              <Layers size={15} />
            </span>
            <span className="hero-proof-badge">
              <Wrench size={15} />
            </span>
          </div>
          <div className="hero-proof-copy">
            <strong>5 000+ {tr("позиций в каталоге")}</strong>
            <span>{tr("Новинки и акции с доставкой по Таджикистану")}</span>
          </div>
        </div>
      </div>

      {/* Right Column: Open KICKS-Style Architectural Stage + Floating Background-Free Product */}
      <div className="hero-kicks-stage product-card">
        <div className="hero-geo-backdrop" aria-hidden="true">
          <span className="hero-geo-circle" />
          <span className="hero-geo-wedge" />
          <span className="hero-geo-dome" />
        </div>

        <div className="hero-product-stage">
          <div className="hero-cutout-image-box product-card-media-wrap">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={current.id}
                className="hero-cutout-motion"
                initial={
                  reduced ? { opacity: 1 } : { opacity: 0, y: 20, scale: 0.93, rotate: -2.5 }
                }
                animate={{ opacity: 1, y: 0, scale: 1, rotate: 0 }}
                exit={reduced ? { opacity: 0 } : { opacity: 0, y: -14, scale: 0.96, rotate: 1.5 }}
                transition={{ duration: reduced ? 0.08 : 0.4, ease: [0.22, 1, 0.36, 1] }}
              >
                <motion.div
                  className="hero-cutout-float"
                  animate={reduced ? undefined : { y: [0, -7, 0] }}
                  transition={
                    reduced
                      ? undefined
                      : { duration: 4.4, repeat: Infinity, ease: "easeInOut" }
                  }
                >
                  <Link
                    href={current.href}
                    className="hero-cutout-link"
                    tabIndex={-1}
                    aria-hidden="true"
                  >
                    {current.imageUrl ? (
                      <Image
                        src={current.imageUrl}
                        alt={current.imageUrl === "/images/editorial/home-mortar-studio.webp" ? "" : translatedName}
                        fill
                        priority
                        sizes="(max-width: 760px) 48vw, (max-width: 1100px) 48vw, 560px"
                        className={current.imageUrl === "/images/editorial/home-mortar-studio.webp" ? "hero-cutout-img hero-studio-image" : "hero-cutout-img"}
                      />
                    ) : (
                      <ProductArt
                        variant={getArtVariant(current.categorySlug ?? undefined, current.name)}
                        className="hero-cutout-art"
                      />
                    )}
                  </Link>
                </motion.div>
              </motion.div>
            </AnimatePresence>
          </div>
          <span className="hero-floor-shadow" aria-hidden="true" />
        </div>

        {/* Bottom-Right Unboxed KICKS Product Caption + Solid Circle Arrow */}
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={current.id}
            className="hero-kicks-caption-wrap"
            initial={reduced ? { opacity: 1 } : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
            transition={{ duration: reduced ? 0.08 : 0.28, ease: [0.22, 1, 0.36, 1] }}
          >
            <Link href={current.href} className="hero-kicks-caption">
              <div className="hero-kicks-caption-text">
                <strong>{translatedName}</strong>
                {priceLabel && <b>{priceLabel}</b>}
              </div>
              <span className="hero-kicks-arrow" aria-hidden="true">
                <ArrowRight size={18} />
              </span>
            </Link>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
