import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { withSessionCookie } from "@/modules/auth/http";
import {
  completeOAuthLogin,
  exchangeOAuthCode,
  getOAuthProvidersStatus,
  isOAuthProvider,
  oauthNonceCookie,
  verifyOAuthState,
} from "@/modules/auth/oauth";
import { adoptGuestCart } from "@/modules/cart/adopt-guest-cart";
import { publicSiteOrigin } from "@/modules/system/site-url";
import { ApiError } from "@/server/api-error";
import { boundedForm } from "@/server/bounded-form";
import { consumeRateLimit } from "@/server/rate-limit";
import { requestIp } from "@/server/request";

function oauthAppOrigin(): string {
  if (process.env.NODE_ENV !== "production") {
    const devUrl = process.env.APP_URL?.trim() || "http://localhost:3000";
    return new URL(devUrl).origin;
  }
  return publicSiteOrigin();
}

async function handleOAuthCallback(
  request: Request,
  providerParam: string,
  params: { code: string | null; state: string | null; error: string | null; user?: string | null },
) {
  const origin = oauthAppOrigin();
  if (
    !isOAuthProvider(providerParam) ||
    (providerParam === "apple" && !getOAuthProvidersStatus().apple)
  ) {
    return NextResponse.redirect(new URL("/auth/login?oauthError=unavailable", origin), 303);
  }
  const nonceCookie = oauthNonceCookie(providerParam);
  let next = "/account";
  let linking = false;
  const failure = (code: string) => {
    const target = linking
      ? `/account/profile?connection=${code}`
      : `/auth/login?next=${encodeURIComponent(next)}&oauthError=${code}`;
    const response = NextResponse.redirect(new URL(target, origin), 303);
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  };
  if (!params.state) return failure("cancelled");
  try {
    const ip = requestIp(request);
    await consumeRateLimit(`oauth-callback-ip:${ip}`, 20, 900);
    const stateData = verifyOAuthState(params.state, providerParam);
    const jar = await cookies();
    if (jar.get(nonceCookie.name)?.value !== stateData.nonce)
      throw new ApiError(400, "oauth_state_invalid", "Сеанс входа устарел. Повторите попытку.");
    next = stateData.next;
    linking = Boolean(stateData.linkSessionId);
    if (params.error || !params.code) {
      const response = failure("cancelled");
      response.cookies.set({ ...nonceCookie, value: "", maxAge: 0 });
      return response;
    }
    const profile = await exchangeOAuthCode({
      provider: providerParam,
      code: params.code,
      origin,
      expectedNonce: stateData.nonce,
      appleUserJson: params.user,
    });
    const session = await completeOAuthLogin(profile, {
      refCode: stateData.refCode,
      ip,
      userAgent: request.headers.get("user-agent") || "",
      linkSessionId: stateData.linkSessionId,
    });
    if (linking) {
      const response = NextResponse.redirect(
        new URL("/account/profile?connection=linked", origin),
        303,
      );
      response.headers.set("Cache-Control", "private, no-store");
      response.cookies.set({ ...nonceCookie, value: "", maxAge: 0 });
      return response;
    }
    const response = withSessionCookie(
      NextResponse.redirect(new URL(stateData.next, origin), 303),
      session.token,
    );
    const adopted = await adoptGuestCart(session.userId, jar.get("kh_cart")?.value).catch(
      () => false,
    );
    if (adopted) response.cookies.delete("kh_cart");
    response.cookies.set({ ...nonceCookie, value: "", maxAge: 0 });
    return response;
  } catch (err) {
    const errors: Record<string, string> = {
      oauth_forbidden: "forbidden",
      oauth_link_conflict: "conflict",
      oauth_link_required: "link_required",
    };
    const staffSignIn =
      !linking && err instanceof ApiError && err.code === "oauth_staff_password_required";
    const response = staffSignIn
      ? NextResponse.redirect(new URL("/auth/password?staff=1", origin), 303)
      : failure(err instanceof ApiError ? (errors[err.code] ?? "failed") : "failed");
    response.headers.set("Cache-Control", "private, no-store");
    response.cookies.set({ ...nonceCookie, value: "", maxAge: 0 });
    return response;
  }
}

export async function GET(request: Request, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  const url = new URL(request.url);
  return handleOAuthCallback(request, provider, {
    code: url.searchParams.get("code"),
    state: url.searchParams.get("state"),
    error: url.searchParams.get("error"),
  });
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ provider: string }> },
) {
  const { provider } = await params;
  const origin = oauthAppOrigin();
  try {
    const form = await boundedForm(request, 32 * 1024);
    const field = (name: string) => {
      const val = form.get(name);
      return typeof val === "string" ? val : null;
    };
    return handleOAuthCallback(request, provider, {
      code: field("code"),
      state: field("state"),
      error: field("error"),
      user: field("user"),
    });
  } catch {
    return NextResponse.redirect(new URL("/auth/login?oauthError=failed", origin), 303);
  }
}
