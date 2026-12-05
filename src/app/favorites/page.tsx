import type { Metadata } from "next";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { FavoritesView } from "@/components/favorites-view";

export const metadata: Metadata = {
  title: "Избранное",
  robots: { index: false, follow: false },
};

export default function FavoritesPage() {
  return (
    <>
      <SiteHeader />
      <FavoritesView />
      <SiteFooter />
    </>
  );
}
