import type { Metadata } from "next";
import { AuthPage } from "@/components/auth/auth-page";
export const metadata: Metadata = { title: "Вход" };
export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; method?: string; channel?: string; oauthError?: string }>;
}) {
  const { next, method, channel, oauthError } = await searchParams;
  const loginChannel = channel === "email" || channel === "sms" ? channel : undefined;
  const passwordAvailable = process.env.AUTH_PASSWORD_LOGIN_DISABLED !== "true";
  return (
    <AuthPage
      mode="login"
      next={next}
      oauthError={oauthError}
      loginExperience={{
        channel: loginChannel,
        code: method === "code" || (!!loginChannel && !passwordAvailable),
        passwordAvailable,
      }}
    />
  );
}
