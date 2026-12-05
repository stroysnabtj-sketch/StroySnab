"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import Script from "next/script";

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
    ym?: (id: number, action: string, ...args: unknown[]) => void;
  }
}

export function AnalyticsScripts({
  nonce,
  gaId,
  ymId,
}: {
  nonce?: string;
  gaId?: string;
  ymId?: string;
}) {
  const pathname = usePathname();
  const cleanGa = gaId?.trim() && /^G-[A-Z0-9]+$/i.test(gaId.trim()) ? gaId.trim() : "";
  const cleanYm = ymId?.trim() && /^\d+$/.test(ymId.trim()) ? ymId.trim() : "";
  const isAdmin = pathname?.startsWith("/admin");

  useEffect(() => {
    if (!pathname || isAdmin) return;
    if (cleanGa && typeof window.gtag === "function") {
      window.gtag("config", cleanGa, { page_path: pathname });
    }
    if (cleanYm && typeof window.ym === "function") {
      window.ym(Number(cleanYm), "hit", pathname);
    }
  }, [pathname, isAdmin, cleanGa, cleanYm]);

  if ((!cleanGa && !cleanYm) || isAdmin) return null;

  return (
    <>
      {cleanGa && (
        <>
          <Script
            id="ga4-loader"
            src={`https://www.googletagmanager.com/gtag/js?id=${cleanGa}`}
            strategy="afterInteractive"
            nonce={nonce || undefined}
          />
          <Script id="ga4-init" strategy="afterInteractive" nonce={nonce || undefined}>
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}window.gtag=gtag;gtag('js',new Date());gtag('config','${cleanGa}',{send_page_view:true});`}
          </Script>
        </>
      )}
      {cleanYm && (
        <Script id="ym-init" strategy="afterInteractive" nonce={nonce || undefined}>
          {`(function(m,e,t,r,i,k,a){m[i]=m[i]||function(){(m[i].a=m[i].a||[]).push(arguments)};m[i].l=1*new Date();for(var j=0;j<document.scripts.length;j++){if(document.scripts[j].src===r){return;}}k=e.createElement(t),a=e.getElementsByTagName(t)[0],k.async=1,k.src=r,a.parentNode.insertBefore(k,a)})(window,document,"script","https://mc.yandex.ru/metrika/tag.js","ym");ym(${cleanYm},"init",{clickmap:true,trackLinks:true,accurateTrackBounce:true});`}
        </Script>
      )}
    </>
  );
}
