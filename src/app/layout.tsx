import { getLocale } from "@/i18n/server";
import { LocaleProvider } from "@/i18n/provider";
import { headers } from "next/headers";
import { CspNonceProvider } from "@/components/csp-nonce-provider";
import type { Metadata } from "next";
import { IBM_Plex_Mono, Inter } from "next/font/google";
import { NavigationProgress } from "@/components/navigation-progress";
import { AnalyticsScripts } from "@/components/analytics-scripts";
import { CompareBar } from "@/components/compare-bar";
import { MobileBottomNav } from "@/components/mobile-bottom-nav";
import { MobileWelcomeSplash } from "@/components/mobile-welcome-splash";
import { SnowfallOverlay } from "@/components/snowfall-overlay";
import { ToastHost } from "@/components/ui-toast";
import { WhatsAppFab } from "@/components/whatsapp-fab";
import { publicSiteOrigin } from "@/modules/system/site-url";
import "leaflet/dist/leaflet.css";
import "./globals.css";
import "./storefront.css";
import "./mobile-header.css";
import "./modern-storefront.css";

const body = Inter({ subsets: ["latin", "cyrillic"], variable: "--font-body", display: "swap" });
const mono = IBM_Plex_Mono({
  subsets: ["latin", "cyrillic"],
  weight: ["400", "500"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(publicSiteOrigin()),
  title: { default: "Stroysnab.tj — стройматериалы в Таджикистане", template: "%s — Stroysnab.tj" },
  description:
    "Строительные материалы от проверенных поставщиков с единым заказом и доставкой по Таджикистану.",
  icons: { icon: "/brand/stroysnab-favicon.png" },
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const locale = await getLocale();
  const nonce = (await headers()).get("x-nonce") ?? "";
  return (
    <html lang={locale} className={`${body.variable} ${mono.variable}`}>
      <body>
        <CspNonceProvider nonce={nonce}>
          <LocaleProvider locale={locale}>
            <NavigationProgress />
            <SnowfallOverlay />
            {children}
            <CompareBar />
            <WhatsAppFab />
            <MobileBottomNav />
            <MobileWelcomeSplash />
            <ToastHost />
            <AnalyticsScripts
              nonce={nonce}
              gaId={process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID}
              ymId={process.env.NEXT_PUBLIC_YANDEX_METRIKA_ID}
            />
          </LocaleProvider>
        </CspNonceProvider>
      </body>
    </html>
  );
}
