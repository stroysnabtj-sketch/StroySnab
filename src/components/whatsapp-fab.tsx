"use client";

import { usePathname } from "next/navigation";
import { MessageCircle } from "lucide-react";
import { useLocale } from "@/i18n/provider";
import { whatsappInquiryHref } from "@/modules/system/public-contacts";
import { useCompareIds } from "./shopper-lists";

export function WhatsAppFab() {
  const pathname = usePathname();
  const { tr } = useLocale();
  const compareIds = useCompareIds();

  if (
    pathname?.startsWith("/admin") ||
    pathname?.startsWith("/auth") ||
    pathname?.startsWith("/checkout")
  ) {
    return null;
  }

  const compareBarVisible = compareIds.length > 0 && pathname !== "/compare";

  return (
    <a
      href={whatsappInquiryHref("Здравствуйте! Подскажите по заказу на Stroysnab.tj")}
      target="_blank"
      rel="noopener noreferrer"
      className={`whatsapp-fab ${compareBarVisible ? "whatsapp-fab-raised" : ""}`}
      aria-label={tr("Написать в WhatsApp")}
      title={tr("Написать в WhatsApp")}
    >
      <MessageCircle size={20} aria-hidden="true" />
    </a>
  );
}
