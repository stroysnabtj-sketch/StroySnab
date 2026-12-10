export function buildContentSecurityPolicy(nonce: string, development: boolean) {
  if (!/^[A-Za-z0-9+/=_-]+$/.test(nonce)) throw new Error("Invalid CSP nonce");
  const hasGa = Boolean(
    process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID?.trim() &&
      /^G-[A-Z0-9]+$/i.test(process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID.trim()),
  );
  const hasYm = Boolean(
    process.env.NEXT_PUBLIC_YANDEX_METRIKA_ID?.trim() &&
      /^\d+$/.test(process.env.NEXT_PUBLIC_YANDEX_METRIKA_ID.trim()),
  );
  const analyticsConnect = [
    ...(hasGa
      ? [
          "https://www.google-analytics.com",
          "https://region1.google-analytics.com",
          "https://www.googletagmanager.com",
        ]
      : []),
    ...(hasYm ? ["https://mc.yandex.ru"] : []),
  ].join(" ");

  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' https://challenges.cloudflare.com${development ? " 'unsafe-eval'" : ""}`,
    development ? "style-src 'self' 'unsafe-inline'" : `style-src 'self' 'nonce-${nonce}'`,
    ...(!development ? ["style-src-attr 'unsafe-inline'"] : []),
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    `connect-src 'self' https://challenges.cloudflare.com https://tile.openstreetmap.org${analyticsConnect ? ` ${analyticsConnect}` : ""}${development ? " ws: wss:" : ""}`,
    "frame-src https://challenges.cloudflare.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self' https://accounts.google.com https://appleid.apple.com",
    "frame-ancestors 'none'",
    "worker-src 'self' blob:",
  ].join("; ");
}
