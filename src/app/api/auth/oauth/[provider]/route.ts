import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  buildOAuthAuthorizationUrl,
  getOAuthProvidersStatus,
  isOAuthProvider,
  oauthNonceCookie,
} from "@/modules/auth/oauth";
import { safeAuthDestination } from "@/modules/auth/destination";
import { normalizeReferralCode, REFERRAL_COOKIE } from "@/modules/referrals/service";
import { publicSiteOrigin } from "@/modules/system/site-url";
import { consumeRateLimit } from "@/server/rate-limit";
import { requestIp } from "@/server/request";

function oauthAppOrigin(): string {
  if (process.env.NODE_ENV !== "production") {
    const devUrl = process.env.APP_URL?.trim() || "http://localhost:3000";
    return new URL(devUrl).origin;
  }
  return publicSiteOrigin();
}

export async function GET(request: Request, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  const origin = oauthAppOrigin();
  const url = new URL(request.url);
  const next = safeAuthDestination(url.searchParams.get("next") ?? undefined);

  if (!isOAuthProvider(provider)) {
    return NextResponse.redirect(new URL("/auth/login?oauthError=unavailable", origin), 303);
  }

  const status = getOAuthProvidersStatus();
  if (!status[provider]) {
    return NextResponse.redirect(
      new URL(`/auth/login?next=${encodeURIComponent(next)}&oauthError=unavailable`, origin),
      303,
    );
  }

  try {
    const ip = requestIp(request);
    await consumeRateLimit(`oauth-start-ip:${ip}`, 30, 900);
    const refCode =
      normalizeReferralCode(url.searchParams.get("ref")) ??
      normalizeReferralCode((await cookies()).get(REFERRAL_COOKIE)?.value) ??
      undefined;
    const authorizationUrl = buildOAuthAuthorizationUrl(provider, {
      origin,
      next,
      refCode,
    });
    const authorization = new URL(authorizationUrl);
    const response = NextResponse.redirect(authorization, 302);
    response.headers.set("Cache-Control", "private, no-store");
    response.cookies.set({
      ...oauthNonceCookie(provider),
      value: authorization.searchParams.get("nonce")!,
    });
    return response;
  } catch {
    return NextResponse.redirect(
      new URL(`/auth/login?next=${encodeURIComponent(next)}&oauthError=failed`, origin),
      303,
    );
  }
}
