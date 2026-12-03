import { AuthPage } from "@/components/auth/auth-page";
export const metadata = { title: "Вход по паролю" };
export default async function PasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; staff?: string }>;
}) {
  const { next = "/admin", staff } = await searchParams;
  return <AuthPage mode="login" passwordLogin staffSignIn={staff === "1"} next={next} />;
}
