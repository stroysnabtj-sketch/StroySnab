import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { normalizeReferralCode, REFERRAL_COOKIE } from "@/modules/referrals/service";
import type { Metadata } from "next";
import { AuthPage } from "@/components/auth/auth-page";
import { getCurrentUser } from "@/modules/auth/session";
import { safeOAuthDestination } from "@/modules/auth/oauth";
export const metadata: Metadata = { title: "Регистрация" };
export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ ref?: string; next?: string }>;
}) {
  const { ref, next } = await searchParams;
  if ((await getCurrentUser())?.role === "CUSTOMER") redirect(safeOAuthDestination(next));
  return (
    <AuthPage
      mode="register"
      refCode={
        normalizeReferralCode(ref) ??
        normalizeReferralCode((await cookies()).get(REFERRAL_COOKIE)?.value) ??
        ""
      }
      next={next}
    />
  );
}
