import type { ReactNode } from "react";
import { PageTransitionShell } from "@/components/page-transition-shell";

/** Directional route entrance transitions synced with bottom & account navigation. */
export default function Template({ children }: { children: ReactNode }) {
  return <PageTransitionShell>{children}</PageTransitionShell>;
}
