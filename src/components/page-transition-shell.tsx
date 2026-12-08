"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";

let lastPathname: string | null = null;

function accountIndex(path: string): number | null {
  if (path === "/account") return 0;
  if (path === "/account/orders") return 1.0;
  if (path.startsWith("/account/orders/")) return 1.1;
  if (path.startsWith("/account/claims")) return 1.2;
  if (path.startsWith("/account/requests") || path.startsWith("/account/procurement")) return 2.0;
  if (path.startsWith("/account/projects")) return 2.1;
  if (path === "/favorites") return 3.0;
  if (path.startsWith("/account/profile")) return 4.0;
  if (path.startsWith("/account/addresses")) return 4.1;
  if (path.startsWith("/account/referral")) return 4.2;
  return null;
}

function mainIndex(path: string): number | null {
  if (path === "/") return 0;
  if (path === "/catalog" || path.startsWith("/catalog/")) return 1;
  if (path.startsWith("/request")) return 2;
  if (path === "/cart") return 3;
  if (path.startsWith("/account") || path === "/favorites" || path === "/compare") return 4;
  return null;
}

type Direction = "none" | "left" | "right" | "vertical";

function resolveDirection(prev: string | null, next: string): Direction {
  if (!prev || prev === next) return "none";

  const prevAcc = accountIndex(prev);
  const nextAcc = accountIndex(next);
  if (prevAcc !== null && nextAcc !== null && prevAcc !== nextAcc) {
    return nextAcc > prevAcc ? "right" : "left";
  }

  const prevMain = mainIndex(prev);
  const nextMain = mainIndex(next);
  if (prevMain !== null && nextMain !== null && prevMain !== nextMain) {
    return nextMain > prevMain ? "right" : "left";
  }

  return "vertical";
}

export function PageTransitionShell({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "/";
  const [direction] = useState<Direction>(() =>
    typeof window === "undefined" ? "none" : resolveDirection(lastPathname, pathname),
  );

  useEffect(() => {
    lastPathname = pathname;
  }, [pathname]);

  return (
    <div className="page-transition-shell" data-dir={direction}>
      {children}
    </div>
  );
}
