import {
  createHmac,
  createPrivateKey,
  createPublicKey,
  randomBytes,
  sign as cryptoSign,
  timingSafeEqual,
  verify as cryptoVerify,
} from "node:crypto";
import bcrypt from "bcryptjs";
import { and, eq, gt, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { customers, oauthAccounts, sessions, userRoles, users } from "@/db/schema";
import { writeAudit } from "@/modules/audit/service";
import { linkReferral, normalizeReferralCode } from "@/modules/referrals/service";
import { ApiError } from "@/server/api-error";
import { safeAuthDestination } from "./destination";
import { hashToken, newSessionToken, sessionExpiry } from "./session";

export type OAuthProvider = "google" | "apple";

export function oauthNonceCookie(provider: OAuthProvider) {
  const production = process.env.NODE_ENV === "production";
  return {
    name: `${production ? "__Host-" : ""}stroysnab_oauth_${provider}`,
    httpOnly: true,
    secure: production || provider === "apple",
    sameSite: provider === "apple" ? ("none" as const) : ("lax" as const),
    path: "/",
    maxAge: 600,
  };
}

export function isOAuthProvider(value: string): value is OAuthProvider {
  return value === "google" || value === "apple";
}

export function getOAuthProvidersStatus(): { google: boolean; apple: boolean } {
  const google = Boolean(
    process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim(),
  );
  const apple = Boolean(
    process.env.AUTH_APPLE_OAUTH_ENABLED === "true" &&
    process.env.APPLE_CLIENT_ID?.trim() &&
    process.env.APPLE_TEAM_ID?.trim() &&
    process.env.APPLE_KEY_ID?.trim() &&
    process.env.APPLE_PRIVATE_KEY?.trim(),
  );
  return { google, apple };
}

function getStateSecret(): string {
  const secret =
    process.env.AUTH_OAUTH_STATE_SECRET?.trim() ||
    process.env.GOOGLE_CLIENT_SECRET?.trim() ||
    process.env.APPLE_PRIVATE_KEY?.trim();
  if (!secret) {
    throw new ApiError(503, "oauth_not_configured", "Вход через соцсети ещё не настроен");
  }
  return secret;
}

export type OAuthStatePayload = {
  provider: OAuthProvider;
  nonce: string;
  next: string;
  refCode?: string;
  linkSessionId?: string;
  exp: number;
};

export function safeOAuthDestination(value?: string) {
  const next = safeAuthDestination(value);
  const path = new URL(next, "https://www.stroysnab.tj").pathname;
  return /^\/auth(?:\/|$)/i.test(path) ? "/account" : next;
}

export function createOAuthState(
  input: { provider: OAuthProvider; next?: string; refCode?: string; linkSessionId?: string },
  secretOverride?: string,
): { state: string; nonce: string } {
  const secret = secretOverride ?? getStateSecret();
  const nonce = randomBytes(16).toString("base64url");
  const payload: OAuthStatePayload = {
    provider: input.provider,
    nonce,
    next: safeOAuthDestination(input.next),
    refCode: normalizeReferralCode(input.refCode) ?? undefined,
    linkSessionId: input.linkSessionId,
    exp: Math.floor(Date.now() / 1000) + 600,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const signature = createHmac("sha256", secret).update(encoded).digest("base64url");
  return { state: `${encoded}.${signature}`, nonce };
}

export function verifyOAuthState(
  rawState: string,
  expectedProvider: OAuthProvider,
  secretOverride?: string,
): OAuthStatePayload {
  const secret = secretOverride ?? getStateSecret();
  const parts = rawState.split(".");
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    throw new ApiError(400, "oauth_state_invalid", "Сеанс входа устарел. Повторите попытку.");
  }
  const [encoded, signature] = parts;
  const expectedSig = createHmac("sha256", secret).update(encoded).digest("base64url");
  const a = Buffer.from(signature, "utf8");
  const b = Buffer.from(expectedSig, "utf8");
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    throw new ApiError(400, "oauth_state_invalid", "Подпись сеанса входа недействительна.");
  }
  let parsed: OAuthStatePayload;
  try {
    parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as OAuthStatePayload;
  } catch {
    throw new ApiError(400, "oauth_state_invalid", "Сеанс входа повреждён.");
  }
  if (
    parsed.provider !== expectedProvider ||
    !parsed.nonce ||
    typeof parsed.exp !== "number" ||
    parsed.exp <= Math.floor(Date.now() / 1000)
  ) {
    throw new ApiError(
      400,
      "oauth_state_expired",
      "Время ожидания входа истекло. Попробуйте снова.",
    );
  }
  return {
    ...parsed,
    next: safeOAuthDestination(parsed.next),
    refCode: normalizeReferralCode(parsed.refCode) ?? undefined,
  };
}

export function oauthCallbackUri(origin: string, provider: OAuthProvider): string {
  return `${origin.replace(/\/$/, "")}/api/auth/oauth/${provider}/callback`;
}

export function buildOAuthAuthorizationUrl(
  provider: OAuthProvider,
  options: { origin: string; next?: string; refCode?: string; linkSessionId?: string },
): string {
  const status = getOAuthProvidersStatus();
  if (!status[provider]) {
    throw new ApiError(503, "oauth_not_configured", "Вход через этот сервис не настроен");
  }
  const { state, nonce } = createOAuthState({
    provider,
    next: options.next,
    refCode: options.refCode,
    linkSessionId: options.linkSessionId,
  });
  const redirectUri = oauthCallbackUri(options.origin, provider);

  if (provider === "google") {
    const params = new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID!.trim(),
      redirect_uri: redirectUri,
      response_type: "code",
      scope: "openid email profile",
      state,
      nonce,
      prompt: "select_account",
    });
    return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
  }

  const params = new URLSearchParams({
    client_id: process.env.APPLE_CLIENT_ID!.trim(),
    redirect_uri: redirectUri,
    response_type: "code",
    response_mode: "form_post",
    scope: "name email",
    state,
    nonce,
  });
  return `https://appleid.apple.com/auth/authorize?${params.toString()}`;
}

type JwksCacheEntry = { keys: (JsonWebKey & { kid?: string })[]; expiresAt: number };
const jwksCache = new Map<string, JwksCacheEntry>();

async function fetchProviderJwks(url: string): Promise<(JsonWebKey & { kid?: string })[]> {
  const cached = jwksCache.get(url);
  if (cached && cached.expiresAt > Date.now()) return cached.keys;
  const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!response.ok) {
    throw new ApiError(
      502,
      "oauth_jwks_unavailable",
      "Не удалось проверить ключи провайдера входа",
    );
  }
  const body = (await response.json()) as { keys?: (JsonWebKey & { kid?: string })[] };
  if (!Array.isArray(body.keys) || !body.keys.length) {
    throw new ApiError(502, "oauth_jwks_empty", "Некорректный ответ ключей провайдера");
  }
  jwksCache.set(url, { keys: body.keys, expiresAt: Date.now() + 3600_000 });
  return body.keys;
}

type OidcClaims = {
  iss?: string;
  aud?: string | string[];
  sub?: string;
  exp?: number;
  nonce?: string;
  email?: string;
  email_verified?: boolean | string;
  hd?: string;
  name?: string;
  given_name?: string;
  family_name?: string;
};

async function verifyOidcIdToken(input: {
  idToken: string;
  jwksUrl: string;
  expectedIssuers: string[];
  expectedAudience: string;
  expectedNonce: string;
}): Promise<OidcClaims> {
  const segments = input.idToken.split(".");
  if (segments.length !== 3) {
    throw new ApiError(400, "oauth_token_invalid", "Некорректный токен идентификации");
  }
  const [rawHeader, rawPayload, rawSignature] = segments;
  let header: { alg?: string; kid?: string };
  let claims: OidcClaims;
  try {
    header = JSON.parse(Buffer.from(rawHeader, "base64url").toString("utf8"));
    claims = JSON.parse(Buffer.from(rawPayload, "base64url").toString("utf8"));
  } catch {
    throw new ApiError(400, "oauth_token_invalid", "Не удалось прочитать токен идентификации");
  }
  if (header.alg !== "RS256" || !header.kid) {
    throw new ApiError(400, "oauth_token_alg", "Неподдерживаемый алгоритм подписи токена");
  }
  const keys = await fetchProviderJwks(input.jwksUrl);
  const jwk = keys.find((k) => k.kid === header.kid);
  if (!jwk) {
    jwksCache.delete(input.jwksUrl);
    throw new ApiError(400, "oauth_key_not_found", "Ключ подписи токена не найден");
  }
  const publicKey = createPublicKey({ key: jwk, format: "jwk" });
  const verified = cryptoVerify(
    "RSA-SHA256",
    Buffer.from(`${rawHeader}.${rawPayload}`, "utf8"),
    publicKey,
    Buffer.from(rawSignature, "base64url"),
  );
  if (!verified) {
    throw new ApiError(
      400,
      "oauth_signature_invalid",
      "Подпись токена провайдера не прошла проверку",
    );
  }
  const nowSec = Math.floor(Date.now() / 1000);
  const audiences = Array.isArray(claims.aud) ? claims.aud : claims.aud ? [claims.aud] : [];
  if (
    !claims.sub ||
    !claims.iss ||
    !input.expectedIssuers.includes(claims.iss) ||
    !audiences.includes(input.expectedAudience) ||
    typeof claims.exp !== "number" ||
    claims.exp <= nowSec ||
    claims.nonce !== input.expectedNonce
  ) {
    throw new ApiError(400, "oauth_claims_invalid", "Данные токена провайдера не прошли проверку");
  }
  return claims;
}

function buildAppleClientSecret(): string {
  const clientId = process.env.APPLE_CLIENT_ID!.trim();
  const teamId = process.env.APPLE_TEAM_ID!.trim();
  const keyId = process.env.APPLE_KEY_ID!.trim();
  const rawPrivateKey = process.env.APPLE_PRIVATE_KEY!.replace(/\\n/g, "\n").trim();
  const now = Math.floor(Date.now() / 1000);
  const header = Buffer.from(
    JSON.stringify({ alg: "ES256", kid: keyId, typ: "JWT" }),
    "utf8",
  ).toString("base64url");
  const payload = Buffer.from(
    JSON.stringify({
      iss: teamId,
      iat: now,
      exp: now + 300,
      aud: "https://appleid.apple.com",
      sub: clientId,
    }),
    "utf8",
  ).toString("base64url");
  const signingInput = `${header}.${payload}`;
  const privateKey = createPrivateKey(rawPrivateKey);
  const signature = cryptoSign("sha256", Buffer.from(signingInput, "utf8"), {
    key: privateKey,
    dsaEncoding: "ieee-p1363",
  }).toString("base64url");
  return `${signingInput}.${signature}`;
}

export type VerifiedOAuthProfile = {
  provider: OAuthProvider;
  providerAccountId: string;
  email: string | null;
  emailVerified: boolean;
  fullName: string | null;
};

export async function exchangeOAuthCode(input: {
  provider: OAuthProvider;
  code: string;
  origin: string;
  expectedNonce: string;
  appleUserJson?: string | null;
}): Promise<VerifiedOAuthProfile> {
  const redirectUri = oauthCallbackUri(input.origin, input.provider);

  if (input.provider === "google") {
    const clientId = process.env.GOOGLE_CLIENT_ID!.trim();
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET!.trim();
    const response = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code: input.code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) {
      throw new ApiError(400, "oauth_exchange_failed", "Не удалось завершить вход через Google");
    }
    const tokenData = (await response.json()) as { id_token?: string };
    if (!tokenData.id_token) {
      throw new ApiError(400, "oauth_missing_id_token", "Google не вернул токен идентификации");
    }
    const claims = await verifyOidcIdToken({
      idToken: tokenData.id_token,
      jwksUrl: "https://www.googleapis.com/oauth2/v3/certs",
      expectedIssuers: ["https://accounts.google.com", "accounts.google.com"],
      expectedAudience: clientId,
      expectedNonce: input.expectedNonce,
    });
    const fullName =
      claims.name?.trim() ||
      [claims.given_name, claims.family_name].filter(Boolean).join(" ").trim() ||
      null;
    return {
      provider: "google",
      providerAccountId: claims.sub!,
      email: claims.email ? claims.email.trim().toLowerCase() : null,
      // Google can only vouch for current ownership of Gmail and Workspace addresses.
      emailVerified:
        (claims.email_verified === true || claims.email_verified === "true") &&
        (Boolean(claims.email?.toLowerCase().endsWith("@gmail.com")) || Boolean(claims.hd)),
      fullName,
    };
  }

  const clientId = process.env.APPLE_CLIENT_ID!.trim();
  const clientSecret = buildAppleClientSecret();
  const response = await fetch("https://appleid.apple.com/auth/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code: input.code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) {
    throw new ApiError(400, "oauth_exchange_failed", "Не удалось завершить вход через Apple");
  }
  const tokenData = (await response.json()) as { id_token?: string };
  if (!tokenData.id_token) {
    throw new ApiError(400, "oauth_missing_id_token", "Apple не вернул токен идентификации");
  }
  const claims = await verifyOidcIdToken({
    idToken: tokenData.id_token,
    jwksUrl: "https://appleid.apple.com/auth/keys",
    expectedIssuers: ["https://appleid.apple.com"],
    expectedAudience: clientId,
    expectedNonce: input.expectedNonce,
  });
  let appleName: string | null = null;
  if (input.appleUserJson) {
    try {
      const parsed = JSON.parse(input.appleUserJson) as {
        name?: { firstName?: string; lastName?: string };
      };
      const joined = [parsed.name?.firstName, parsed.name?.lastName]
        .filter(Boolean)
        .join(" ")
        .trim();
      if (joined) appleName = joined.slice(0, 120);
    } catch {
      // Ignore malformed optional Apple user payload
    }
  }
  return {
    provider: "apple",
    providerAccountId: claims.sub!,
    email: claims.email ? claims.email.trim().toLowerCase() : null,
    emailVerified: claims.email_verified === true || claims.email_verified === "true",
    fullName: appleName,
  };
}

function assertOAuthCustomer(
  account: typeof users.$inferSelect | undefined,
  mayShowStaffSignIn: boolean,
): asserts account is typeof users.$inferSelect {
  if (!account || account.status !== "ACTIVE" || account.deletedAt)
    throw new ApiError(403, "oauth_forbidden", "Аккаунт недоступен для входа.");
  if (account.role !== "CUSTOMER") {
    if (mayShowStaffSignIn && account.role !== "GUEST" && !account.role.startsWith("SUPPLIER_"))
      throw new ApiError(
        403,
        "oauth_staff_password_required",
        "Войдите с паролем и кодом из письма.",
      );
    throw new ApiError(403, "oauth_forbidden", "Аккаунт недоступен для входа.");
  }
}

export async function completeOAuthLogin(
  profile: VerifiedOAuthProfile,
  meta: { refCode?: string; ip: string; userAgent: string; linkSessionId?: string },
): Promise<{ token: string; userId: string; role: "CUSTOMER" }> {
  const db = await getDb();
  const token = newSessionToken();
  const normalizedEmail = profile.email?.trim().toLowerCase() || null;

  const result = await db.transaction(async (tx) => {
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtext(${`oauth:${profile.provider}:${profile.providerAccountId}`}))`,
    );
    if (normalizedEmail)
      await tx.execute(
        sql`select pg_advisory_xact_lock(hashtext(${`auth-email:${normalizedEmail}`}))`,
      );
    const [existingLink] = await tx
      .select({ userId: oauthAccounts.userId })
      .from(oauthAccounts)
      .where(
        and(
          eq(oauthAccounts.provider, profile.provider),
          eq(oauthAccounts.providerAccountId, profile.providerAccountId),
        ),
      )
      .limit(1);

    let userId: string | null = existingLink?.userId ?? null;
    if (meta.linkSessionId) {
      const [activeSession] = await tx
        .select({ userId: sessions.userId })
        .from(sessions)
        .where(and(eq(sessions.id, meta.linkSessionId), gt(sessions.expiresAt, new Date())));
      if (!activeSession)
        throw new ApiError(401, "oauth_forbidden", "Сеанс истёк. Войдите в кабинет заново.");
      if (userId && userId !== activeSession.userId)
        throw new ApiError(
          409,
          "oauth_link_conflict",
          "Этот способ входа уже связан с другим аккаунтом.",
        );
      userId = activeSession.userId;
    }

    if (!existingLink && normalizedEmail) {
      const [byEmail] = await tx.select().from(users).where(eq(users.email, normalizedEmail));
      if (byEmail) {
        if (userId && profile.emailVerified && byEmail.id !== userId) {
          throw new ApiError(
            409,
            "oauth_link_conflict",
            "Этот адрес уже связан с другим аккаунтом.",
          );
        }
        if (!userId) {
          assertOAuthCustomer(byEmail, profile.emailVerified);
          if (!profile.emailVerified || !byEmail.emailVerifiedAt) {
            throw new ApiError(
              409,
              "oauth_link_required",
              "Войдите по коду из письма и подключите этот способ входа в профиле.",
            );
          }
          userId = byEmail.id;
        }
      }
    }

    if (userId) {
      const [existingUser] = await tx
        .select()
        .from(users)
        .where(eq(users.id, userId))
        .for("update");
      assertOAuthCustomer(existingUser, !meta.linkSessionId);
      if (!existingLink) {
        if (!meta.linkSessionId && existingUser.email?.toLowerCase() !== normalizedEmail) {
          throw new ApiError(
            409,
            "oauth_link_required",
            "Войдите по коду из письма и подключите этот способ входа в профиле.",
          );
        }
        await tx.insert(oauthAccounts).values({
          userId,
          provider: profile.provider,
          providerAccountId: profile.providerAccountId,
          email: normalizedEmail,
        });
      }
      if (meta.linkSessionId) {
        await writeAudit(tx, {
          actorUserId: userId,
          actorRole: "CUSTOMER",
          action: "user.oauth_linked",
          entity: "user",
          entityId: userId,
          data: { provider: profile.provider },
          ip: meta.ip,
        });
        return { value: { token: "", userId, role: "CUSTOMER" as const } };
      }
      await tx
        .update(users)
        .set({
          lastLoginAt: new Date(),
          failedLoginAttempts: 0,
          lockedUntil: null,
        })
        .where(eq(users.id, userId));
    } else {
      const displayName =
        profile.fullName?.trim().slice(0, 120) ||
        (normalizedEmail ? normalizedEmail.split("@")[0].slice(0, 80) : "") ||
        "Покупатель";
      const randomPasswordHash = await bcrypt.hash(randomBytes(32).toString("hex"), 12);
      const [createdUser] = await tx
        .insert(users)
        .values({
          email: normalizedEmail && profile.emailVerified ? normalizedEmail : null,
          emailVerifiedAt: normalizedEmail && profile.emailVerified ? new Date() : null,
          fullName: displayName,
          passwordHash: randomPasswordHash,
          role: "CUSTOMER",
          status: "ACTIVE",
          termsAcceptedAt: new Date(),
          termsVersion: "2026-10-30",
          lastLoginAt: new Date(),
        })
        .returning({ id: users.id });
      userId = createdUser.id;

      const [customer] = await tx
        .insert(customers)
        .values({
          userId,
          fullName: displayName,
          source: profile.provider,
        })
        .returning({ id: customers.id });

      await linkReferral(tx, customer.id, meta.refCode, meta.ip);
      await tx.insert(userRoles).values({ userId, role: "CUSTOMER" }).onConflictDoNothing();
      await tx.insert(oauthAccounts).values({
        userId,
        provider: profile.provider,
        providerAccountId: profile.providerAccountId,
        email: normalizedEmail,
      });
      await writeAudit(tx, {
        actorUserId: userId,
        actorRole: "CUSTOMER",
        action: "user.oauth_registered",
        entity: "user",
        entityId: userId,
        data: { provider: profile.provider, termsVersion: "2026-10-30" },
        ip: meta.ip,
      });
    }

    await tx.insert(sessions).values({
      userId,
      tokenHash: hashToken(token),
      expiresAt: sessionExpiry(),
      ip: meta.ip,
      userAgent: meta.userAgent.slice(0, 500),
    });
    await writeAudit(tx, {
      actorUserId: userId,
      actorRole: "CUSTOMER",
      action: "user.oauth_login",
      entity: "user",
      entityId: userId,
      data: { provider: profile.provider },
      ip: meta.ip,
    });

    return { value: { token, userId, role: "CUSTOMER" as const } };
  });

  return result.value;
}
