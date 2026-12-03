import { afterAll, describe, expect, it } from "vitest";
import { randomInt } from "node:crypto";
import { closeDb, getDb } from "@/db";
import { sessions, users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { completeOAuthLogin, createOAuthState, verifyOAuthState } from "@/modules/auth/oauth";
import { registerCustomer } from "@/modules/auth/service";
import { hashToken } from "@/modules/auth/session";
import { getReferralSummary } from "@/modules/referrals/service";

afterAll(async () => {
  await closeDb();
});

describe("OAuth 2.0 / OIDC login", () => {
  it("returns to the account when OAuth starts with a registration destination", () => {
    const secret = "unit-test-oauth-secret-32-chars-minimum";
    const { state } = createOAuthState(
      { provider: "google", next: "/auth/register?ref=123" },
      secret,
    );
    expect(verifyOAuthState(state, "google", secret).next).toBe("/account");
  });

  it("reuses the confirmed customer across Google and Apple and links a hidden Apple address explicitly", async () => {
    const db = await getDb();
    const email = `customer-${crypto.randomUUID()}@gmail.com`;
    const [user] = await db
      .insert(users)
      .values({
        email,
        emailVerifiedAt: new Date(),
        passwordHash: "unused",
      })
      .returning();
    const meta = { ip: "127.0.0.1", userAgent: "Vitest" };
    const google = {
      provider: "google" as const,
      providerAccountId: crypto.randomUUID(),
      email: email.toUpperCase(),
      emailVerified: true,
      fullName: null,
    };
    const session = await completeOAuthLogin(google, meta);
    expect(session.userId).toBe(user.id);
    await expect(
      completeOAuthLogin(
        {
          ...google,
          provider: "apple",
          providerAccountId: crypto.randomUUID(),
        },
        meta,
      ),
    ).resolves.toMatchObject({ userId: user.id });

    const hiddenApple = {
      ...google,
      provider: "apple" as const,
      providerAccountId: crypto.randomUUID(),
      email: `${crypto.randomUUID()}@privaterelay.appleid.com`,
    };
    const [stored] = await db
      .select()
      .from(sessions)
      .where(eq(sessions.tokenHash, hashToken(session.token)));
    await expect(
      completeOAuthLogin(hiddenApple, { ...meta, linkSessionId: stored.id }),
    ).resolves.toMatchObject({ userId: user.id });
    await expect(completeOAuthLogin({ ...hiddenApple, email: null }, meta)).resolves.toMatchObject({
      userId: user.id,
    });
    const another = await completeOAuthLogin(
      {
        ...google,
        providerAccountId: crypto.randomUUID(),
        email: null,
      },
      meta,
    );
    const [anotherSession] = await db
      .select()
      .from(sessions)
      .where(eq(sessions.tokenHash, hashToken(another.token)));
    await expect(
      completeOAuthLogin(hiddenApple, { ...meta, linkSessionId: anotherSession.id }),
    ).rejects.toMatchObject({ code: "oauth_link_conflict" });
    const [after] = await db.select().from(users).where(eq(users.id, user.id));
    expect(after.email).toBe(email);

    await expect(
      completeOAuthLogin(
        {
          ...google,
          providerAccountId: crypto.randomUUID(),
          emailVerified: false,
        },
        meta,
      ),
    ).rejects.toMatchObject({ code: "oauth_link_required" });
  });

  it("signs and verifies OAuth state with safe destination and referral code", () => {
    const secret = "unit-test-oauth-secret-32-chars-minimum";
    const { state, nonce } = createOAuthState(
      { provider: "google", next: "/checkout", refCode: "ab12cd34" },
      secret,
    );
    const verified = verifyOAuthState(state, "google", secret);
    expect(verified.nonce).toBe(nonce);
    expect(verified.next).toBe("/checkout");
    expect(verified.provider).toBe("google");
    expect(() => verifyOAuthState(state, "apple", secret)).toThrow();
    expect(() => verifyOAuthState(`${state}tampered`, "google", secret)).toThrow();
  });

  it("registers a new customer via OAuth, links referral, and reuses the account on repeat login", async () => {
    const inviter = await registerCustomer(
      {
        fullName: "Пригласивший OAuth",
        phone: `+992${randomInt(100000000, 999999999)}`,
        password: "Password123!",
        termsAccepted: true,
      },
      "127.0.0.1",
    );
    const inviterSummary = await getReferralSummary(inviter.id);
    const uniqueSub = `google-sub-${crypto.randomUUID()}`;
    const email = `oauth-${crypto.randomUUID()}@example.test`;

    const first = await completeOAuthLogin(
      {
        provider: "google",
        providerAccountId: uniqueSub,
        email,
        emailVerified: true,
        fullName: "Фарход Одинаев",
      },
      {
        refCode: inviterSummary.code,
        ip: "127.0.0.1",
        userAgent: "Vitest",
      },
    );
    expect(first.role).toBe("CUSTOMER");
    expect(first.token.length).toBeGreaterThan(20);

    const db = await getDb();
    const [storedSession] = await db
      .select()
      .from(sessions)
      .where(eq(sessions.tokenHash, hashToken(first.token)));
    expect(storedSession?.userId).toBe(first.userId);

    const updatedSummary = await getReferralSummary(inviter.id);
    expect(updatedSummary.stats.invited).toBe(1);

    const second = await completeOAuthLogin(
      {
        provider: "google",
        providerAccountId: uniqueSub,
        email,
        emailVerified: true,
        fullName: "Фарход Одинаев",
      },
      {
        ip: "127.0.0.1",
        userAgent: "Vitest",
      },
    );
    expect(second.userId).toBe(first.userId);
  });

  it("blocks staff accounts from bypassing password + email OTP via OAuth", async () => {
    await expect(
      completeOAuthLogin(
        {
          provider: "google",
          providerAccountId: `staff-attempt-${crypto.randomUUID()}`,
          email: "admin@stroyhub.tj",
          emailVerified: true,
          fullName: "Admin",
        },
        { ip: "127.0.0.1", userAgent: "Vitest" },
      ),
    ).rejects.toMatchObject({ status: 403, code: "oauth_staff_password_required" });
  });

  it("keeps disabled accounts on the account-unavailable path", async () => {
    const db = await getDb();
    const email = `disabled-${crypto.randomUUID()}@gmail.com`;
    await db.insert(users).values({ email, passwordHash: "unused", status: "DISABLED" });
    await expect(
      completeOAuthLogin(
        {
          provider: "google",
          providerAccountId: crypto.randomUUID(),
          email,
          emailVerified: true,
          fullName: null,
        },
        { ip: "127.0.0.1", userAgent: "Vitest" },
      ),
    ).rejects.toMatchObject({
      status: 403,
      code: "oauth_forbidden",
    });
  });
});
