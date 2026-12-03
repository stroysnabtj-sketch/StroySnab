import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { and, eq, gt } from "drizzle-orm";
import { getDb } from "@/db";
import { sessions } from "@/db/schema";
import {
  buildOAuthAuthorizationUrl,
  getOAuthProvidersStatus,
  isOAuthProvider,
  oauthNonceCookie,
  safeOAuthDestination,
} from "@/modules/auth/oauth";
import { hashToken, requireCustomer, SESSION_COOKIE } from "@/modules/auth/session";
import { normalizeReferralCode, REFERRAL_COOKIE } from "@/modules/referrals/service";
import { publicSiteOrigin } from "@/modules/system/site-url";
import { consumeRateLimit } from "@/server/rate-limit";
import { requestIp } from "@/server/request";
import { assertSameOrigin } from "@/server/security";
import { ApiError, errorResponse } from "@/server/api-error";

function oauthAppOrigin(): string {
  if (process.env.NODE_ENV !== "production") {
    const devUrl = process.env.APP_URL?.trim() || "http://localhost:3000";
    return new URL(devUrl).origin;
  }
  return publicSiteOrigin();
}

async function startOAuth(request: Request, provider: string, link = false) {
  const origin = oauthAppOrigin();
  const url = new URL(request.url);
  const next = link
    ? "/account/profile"
    : safeOAuthDestination(url.searchParams.get("next") ?? undefined);

  if (!isOAuthProvider(provider)) {
    if (link) return errorResponse(new ApiError(404, "oauth_not_configured", "Способ входа недоступен"));
    return NextResponse.redirect(new URL("/auth/login?oauthError=unavailable", origin), 303);
  }

  const status = getOAuthProvidersStatus();
  if (!status[provider]) {
    if (link) return errorResponse(new ApiError(503, "oauth_not_configured", "Способ входа недоступен"));
    return NextResponse.redirect(
      new URL(`/auth/login?next=${encodeURIComponent(next)}&oauthError=unavailable`, origin),
      303,
    );
  }

  try {
    const ip = requestIp(request);
    await consumeRateLimit(`oauth-start-ip:${ip}`, 30, 900);
    const jar = await cookies();
    let linkSessionId: string | undefined;
    if (link) {
      assertSameOrigin(request);
      const user = await requireCustomer();
      const token = jar.get(SESSION_COOKIE)?.value;
      const db = await getDb();
      const [session] = token
        ? await db
            .select({ id: sessions.id })
            .from(sessions)
            .where(
              and(
                eq(sessions.userId, user.id),
                eq(sessions.tokenHash, hashToken(token)),
                gt(sessions.expiresAt, new Date()),
              ),
            )
        : [];
      if (!session) throw new ApiError(401, "unauthorized", "Требуется вход в кабинет");
      linkSessionId = session.id;
    }
    const refCode = link
      ? undefined
      : (normalizeReferralCode(url.searchParams.get("ref")) ??
        normalizeReferralCode(jar.get(REFERRAL_COOKIE)?.value) ??
        undefined);
    const authorizationUrl = buildOAuthAuthorizationUrl(provider, {
      origin,
      next,
      refCode,
      linkSessionId,
    });
    const authorization = new URL(authorizationUrl);
    const response = link
      ? NextResponse.json({ authorizationUrl })
      : NextResponse.redirect(authorization, 302);
    response.headers.set("Cache-Control", "private, no-store");
    response.cookies.set({
      ...oauthNonceCookie(provider),
      value: authorization.searchParams.get("nonce")!,
    });
    return response;
  } catch (error) {
    if (link) return errorResponse(error);
    return NextResponse.redirect(
      new URL(`/auth/login?next=${encodeURIComponent(next)}&oauthError=failed`, origin),
      303,
    );
  }
}

export async function GET(request: Request, { params }: { params: Promise<{ provider: string }> }) {
  return startOAuth(request, (await params).provider);
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ provider: string }> },
) {
  return startOAuth(request, (await params).provider, true);
}
