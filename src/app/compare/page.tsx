import type { Metadata } from "next";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { CompareView } from "@/components/compare-view";

export const metadata: Metadata = {
  title: "Сравнение товаров",
  robots: { index: false, follow: false },
};

export default function ComparePage() {
  return (
    <>
      <SiteHeader />
      <CompareView />
      <SiteFooter />
    </>
  );
}
