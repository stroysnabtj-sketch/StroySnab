"use client";
import { syncCart } from "./cart-membership";
import { BrandMark } from "./brand-mark";
import { useLocale } from "@/i18n/provider";
import { LanguageSwitch } from "./language-switch";
import Link from "next/link";
import { Bell, Heart, PanelsTopLeft, MapPin, Menu, Search, ShoppingCart, UserRound, X } from "lucide-react";
import { HeaderSearch } from "@/components/header-search";
import { whatsappInquiryHref } from "@/modules/system/public-contacts";
import { useFavoriteIds } from "@/components/shopper-lists";
import { useEffect, useRef, useState } from "react";
export function SiteHeader({ className = "" }: { className?: string }) {
  const { tr } = useLocale();
  const favoriteIds = useFavoriteIds();
  const [open, setOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const [compact, setCompact] = useState(false);
  const [searchPinned, setSearchPinned] = useState(false);
  useEffect(() => {
    if (!open && !notifOpen) return;
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      if (open) {
        setOpen(false);
        menuButton.current?.focus({ preventScroll: true });
      }
      if (notifOpen) setNotifOpen(false);
    }
    function closeOutside(event: MouseEvent) {
      if (notifOpen && !notifRef.current?.contains(event.target as Node)) {
        setNotifOpen(false);
      }
    }
    document.addEventListener("keydown", closeOnEscape);
    document.addEventListener("mousedown", closeOutside);
    return () => {
      document.removeEventListener("keydown", closeOnEscape);
      document.removeEventListener("mousedown", closeOutside);
    };
  }, [open, notifOpen]);
  useEffect(() => {
    if (searchPinned)
      document
        .querySelector<HTMLInputElement>(".site-header .header-search input")
        ?.focus({ preventScroll: true });
  }, [searchPinned]);
  useEffect(() => {
    let rafId = 0;
    const sync = () => {
      rafId = 0;
      const y = window.scrollY;
      if (searchPinned && y >= 24) return;
      if (y < 24) setSearchPinned(false);
      if (document.activeElement?.closest(".header-search-wrap")) return;
      setCompact((prev) => {
        if (y > 110) return true;
        if (y < 24) return false;
        return prev;
      });
    };
    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(sync);
    };
    sync();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
    };
  }, [searchPinned]);
  const [session, setSession] = useState<{ role?: string; cartCount?: number }>({});
  useEffect(() => {
    let controller = new AbortController();
    const refresh = () => {
      controller.abort();
      controller = new AbortController();
      const { signal } = controller;
      fetch("/api/auth/me", { signal: controller.signal, cache: "no-store" })
        .then((r) => (r.ok ? r.json() : {}))
        .then((data: { role?: string; cartCount?: number; cartOfferIds?: string[] }) => {
          if (signal.aborted) return;
          setSession(data);
          if (Array.isArray(data.cartOfferIds)) syncCart(data.cartOfferIds);
        })
        .catch(() => {});
    };
    refresh();
    window.addEventListener("cartUpdated", refresh);
    return () => {
      controller.abort();
      window.removeEventListener("cartUpdated", refresh);
    };
  }, []);
  const staff =
    session.role &&
    !session.role.startsWith("SUPPLIER_") &&
    session.role !== "CUSTOMER" &&
    session.role !== "GUEST";
  const accountHref = staff ? "/admin" : "/account";
  return (
    <header className={`site-header ${compact ? "header-compact" : ""} ${className}`}>
      <div className="header-utility">
        <div className="shell">
          <span>
            <MapPin size={13} /> {tr("Таджикистан · Доставка на объект · Единый заказ")}
          </span>
          <nav aria-label={tr("Информация")}>
            <Link href="/catalog/request">{tr("Заявка на товар")}</Link>
            <Link href="/delivery">{tr("Доставка и оплата")}</Link>
            <Link href="/contacts">{tr("Контакты")}</Link>
          </nav>
        </div>
      </div>
      <div className="shell header-inner">
        <Link href="/" className="brand" aria-label={tr("Stroysnab.tj — на главную")}>
          <BrandMark />
        </Link>
        <Link className="header-catalog-button" href="/catalog">
          <PanelsTopLeft size={18} /> {tr("Каталог")}
        </Link>
        <HeaderSearch />
        <div className="header-actions">
          <LanguageSwitch />
          {compact && (
            <button
              type="button"
              className="header-search-toggle"
              aria-label={tr("Открыть поиск")}
              onClick={() => {
                setSearchPinned(true);
                setCompact(false);
              }}
            >
              <Search size={20} />
            </button>
          )}
          <div className="header-notif-wrap" ref={notifRef}>
            <button
              type="button"
              className="header-notif-btn"
              aria-label={tr("Уведомления")}
              aria-expanded={notifOpen}
              onClick={() => setNotifOpen((v) => !v)}
            >
              <Bell size={20} aria-hidden="true" />
              <span className="header-notif-dot" aria-hidden="true" />
            </button>
            {notifOpen && (
              <div className="header-notif-popover" role="region" aria-label={tr("Уведомления")}>
                <div className="header-notif-head">
                  <strong>{tr("Уведомления")}</strong>
                  <button
                    type="button"
                    aria-label={tr("Закрыть")}
                    onClick={() => setNotifOpen(false)}
                  >
                    <X size={15} />
                  </button>
                </div>
                <Link href="/account/orders" onClick={() => setNotifOpen(false)}>
                  <strong>{tr("Статусы заказов")}</strong>
                  <span>{tr("Отслеживайте доставку и готовность заказов")}</span>
                </Link>
                <Link href="/#home-collections" onClick={() => setNotifOpen(false)}>
                  <strong>{tr("Новинки и акции")}</strong>
                  <span>{tr("Свежие поступления и выгодные предложения")}</span>
                </Link>
              </div>
            )}
          </div>
          <Link
            className="header-action header-favorites-action"
            href="/favorites"
            aria-label={tr("Избранное")}
          >
            <span className="cart-icon-wrap">
              <Heart size={20} />
              {favoriteIds.length > 0 && (
                <span key={favoriteIds.length} className="cart-counter">
                  {favoriteIds.length}
                </span>
              )}
            </span>
            <span>{tr("Избранное")}</span>
          </Link>
          <Link
            className="header-action header-account-action"
            href={accountHref}
            aria-label={staff ? tr("Управление") : tr("Кабинет")}
          >
            <UserRound size={21} />
            <span>{staff ? tr("Управление") : tr("Кабинет")}</span>
          </Link>
          <Link className="header-action header-cart-action" href="/cart" aria-label={tr("Корзина")}>
            <span className="cart-icon-wrap" data-cart-target>
              <ShoppingCart size={21} />
              {Boolean(session.cartCount) && (
                <span key={session.cartCount} className="cart-counter">
                  {session.cartCount}
                </span>
              )}
            </span>
            <span>{tr("Корзина")}</span>
          </Link>
          <button
            ref={menuButton}
            type="button"
            className="menu-button"
            onClick={() => setOpen(!open)}
            aria-expanded={open}
            aria-controls="mobile-site-nav"
            aria-label={open ? tr("Закрыть меню") : tr("Открыть меню")}
          >
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </div>
      {open && (
        <div className="mobile-site-menu">
          <div className="mobile-site-scrim" aria-hidden="true" onClick={() => setOpen(false)} />
          <nav className="mobile-site-nav shell" id="mobile-site-nav" aria-label={tr("Меню")}>
            <Link href="/catalog" onClick={() => setOpen(false)}>
              {tr("Каталог")}
            </Link>
            <Link href="/favorites" onClick={() => setOpen(false)}>
              {tr("Избранное")}
              {favoriteIds.length > 0 ? ` (${favoriteIds.length})` : ""}
            </Link>
            <Link href="/compare" onClick={() => setOpen(false)}>
              {tr("Сравнение товаров")}
            </Link>
            <Link href={accountHref} onClick={() => setOpen(false)}>
              {staff ? tr("Управление") : tr("Личный кабинет")}
            </Link>
            <Link href="/catalog/request" onClick={() => setOpen(false)}>
              {tr("Заявка на товар")}
            </Link>
            <Link href="/request" onClick={() => setOpen(false)}>
              {tr("Смета")}
            </Link>
            <Link href="/delivery" onClick={() => setOpen(false)}>
              {tr("Доставка и оплата")}
            </Link>
            <a
              href={whatsappInquiryHref("Здравствуйте! Подскажите по заказу на Stroysnab.tj")}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setOpen(false)}
            >
              {tr("Написать в WhatsApp")}
            </a>
            <Link href="/contacts" onClick={() => setOpen(false)}>
              {tr("Контакты")}
            </Link>
          </nav>
        </div>
      )}
    </header>
  );
}
