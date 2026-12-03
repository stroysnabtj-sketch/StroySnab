import type { Locale } from "@/i18n/types";
import { linkReferral } from "@/modules/referrals/service";
import { requestContactCode } from "./contact-code";
import { sendContactCode, type CodeDelivery } from "./code-delivery";
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { and, eq, gt, isNull, or, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { customers, passwordResets, sessions, userRoles, users } from "@/db/schema";
import { ApiError } from "@/server/api-error";
import { normalizePhone } from "@/modules/system/phone";
import { writeAudit } from "@/modules/audit/service";
import { hashToken, newSessionToken, sessionExpiry } from "./session";
import { forgotSchema, loginSchema, profileSchema, registerSchema, resetSchema } from "./schemas";

export const TERMS_VERSION = "2026-10-30";

function accountLocked(until: Date) {
  return new ApiError(429, "account_locked", "Слишком много попыток. Повторите позже", undefined, {
    "Retry-After": String(Math.max(1, Math.ceil((until.getTime() - Date.now()) / 1000))),
  });
}

export async function registerCustomer(input: unknown, ip: string) {
  const data = registerSchema.parse(input);
  const phone = normalizePhone(data.phone);
  const email = data.email?.trim() ? data.email.trim().toLowerCase() : null;
  const db = await getDb();

  const [duplicate] = await db
    .select({ id: users.id })
    .from(users)
    .where(or(eq(users.phone, phone), email ? eq(users.email, email) : sql`false`))
    .limit(1);
  if (duplicate) {
    throw new ApiError(
      400,
      "user_exists",
      "Пользователь с таким телефоном или e-mail уже существует",
    );
  }

  const passwordHash = await bcrypt.hash(data.password, 12);

  try {
    return await db.transaction(async (tx) => {
      const [user] = await tx
        .insert(users)
        .values({
          phone,
          email,
          passwordHash,
          role: "CUSTOMER",
          termsAcceptedAt: new Date(),
          termsVersion: TERMS_VERSION,
        })
        .returning();

      const [customer] = await tx
        .insert(customers)
        .values({
          userId: user.id,
          fullName: data.fullName,
          source: "direct",
        })
        .returning();

      await linkReferral(tx, customer.id, data.refCode, ip);
      await tx.insert(userRoles).values({ userId: user.id, role: "CUSTOMER" });
      await writeAudit(tx, {
        actorUserId: user.id,
        actorRole: "CUSTOMER",
        action: "user.terms_accepted",
        entity: "user",
        entityId: user.id,
        data: { version: TERMS_VERSION },
        ip,
      });

      return { id: user.id, customerId: customer.id, phone: user.phone };
    });
  } catch (error: unknown) {
    const cause = (error as { cause?: { code?: string; message?: string } })?.cause;
    const code = (error as { code?: string })?.code ?? cause?.code;
    const msg = `${String(error)} ${cause?.message ?? ""}`;
    if (code === "23505" || msg.includes("unique") || msg.includes("duplicate")) {
      throw new ApiError(
        400,
        "user_exists",
        "Пользователь с таким телефоном или e-mail уже существует",
      );
    }
    throw error;
  }
}

export async function login(
  input: unknown,
  ip: string,
  userAgent: string,
  superAdminOnly = false,
  deliver: CodeDelivery = sendContactCode,
  locale: Locale = "ru",
) {
  const data = loginSchema.parse(input);
  const db = await getDb();
  const identifier = data.identifier.trim();
  const normalized = identifier.toLowerCase();
  let phoneNormalized = normalized;
  if (!identifier.includes("@")) {
    try {
      phoneNormalized = normalizePhone(identifier);
    } catch {
      // keep identifier if normalize fails
    }
  }
  const [user] = await db
    .select()
    .from(users)
    .where(
      and(
        or(
          eq(users.email, normalized),
          eq(users.phone, normalized),
          eq(users.phone, phoneNormalized),
        ),
        isNull(users.deletedAt),
      ),
    )
    .limit(1);

  if (
    !user ||
    user.role.startsWith("SUPPLIER_") ||
    user.status !== "ACTIVE" ||
    (superAdminOnly && user.role !== "SUPER_ADMIN")
  ) {
    throw new ApiError(401, "invalid_credentials", "Неверный логин или пароль");
  }
  if (user.lockedUntil && user.lockedUntil > new Date()) {
    throw accountLocked(user.lockedUntil);
  }

  const valid = await bcrypt.compare(data.password, user.passwordHash);
  if (!valid) {
    await db.transaction(async (tx) => {
      const [current] = await tx.select().from(users).where(eq(users.id, user.id)).for("update");
      if (current && (!current.lockedUntil || current.lockedUntil <= new Date()))
        await tx
          .update(users)
          .set({
            failedLoginAttempts: current.failedLoginAttempts + 1,
            lockedUntil:
              current.failedLoginAttempts + 1 >= 10 ? new Date(Date.now() + 900000) : null,
          })
          .where(eq(users.id, current.id));
    });
    throw new ApiError(401, "invalid_credentials", "Неверный логин или пароль");
  }

  if (process.env.STAFF_EMAIL_OTP_REQUIRED === "true" && user.role !== "CUSTOMER") {
    if (!user.email)
      throw new ApiError(
        403,
        "staff_email_required",
        "Для входа сотрудника необходимо настроить почту",
      );
    const challenge = await requestContactCode(
      { purpose: "login", channel: "email", identifier: user.email },
      ip,
      deliver,
      { userId: user.id, passwordHash: user.passwordHash },
      locale,
    );
    return { token: "", role: user.role, userId: user.id, challenge };
  }
  const token = newSessionToken();
  await db.transaction(async (tx) => {
    const [current] = await tx.select().from(users).where(eq(users.id, user.id)).for("update");
    if (
      !current ||
      current.status !== "ACTIVE" ||
      current.role.startsWith("SUPPLIER_") ||
      (superAdminOnly && current.role !== "SUPER_ADMIN") ||
      current.deletedAt ||
      current.passwordHash !== user.passwordHash ||
      current.role !== user.role ||
      (process.env.STAFF_EMAIL_OTP_REQUIRED === "true" && current.role !== "CUSTOMER")
    )
      throw new ApiError(401, "invalid_credentials", "Войдите заново");
    if (current.lockedUntil && current.lockedUntil > new Date())
      throw accountLocked(current.lockedUntil);
    await tx
      .update(users)
      .set({ failedLoginAttempts: 0, lockedUntil: null, lastLoginAt: new Date() })
      .where(eq(users.id, user.id));
    await tx.insert(sessions).values({
      userId: user.id,
      tokenHash: hashToken(token),
      expiresAt: sessionExpiry(),
      ip,
      userAgent: userAgent.slice(0, 500),
    });
    await writeAudit(tx, {
      actorUserId: user.id,
      actorRole: user.role,
      action: "user.login",
      entity: "user",
      entityId: user.id,
      ip,
    });
  });
  return { token, role: user.role, userId: user.id };
}

export async function logout(token: string | undefined, ip: string) {
  if (!token) return;
  const db = await getDb();
  const [session] = await db
    .select()
    .from(sessions)
    .where(eq(sessions.tokenHash, hashToken(token)))
    .limit(1);
  if (session) {
    await db.transaction(async (tx) => {
      await tx.delete(sessions).where(eq(sessions.id, session.id));
      await writeAudit(tx, {
        actorUserId: session.userId,
        action: "user.logout",
        entity: "user",
        entityId: session.userId,
        ip,
      });
    });
  }
}

export async function forgotPassword(input: unknown) {
  const { email } = forgotSchema.parse(input);
  const db = await getDb();
  const [user] = await db.select().from(users).where(eq(users.email, email.toLowerCase())).limit(1);
  if (!user) return { developmentToken: undefined };

  const token = randomBytes(32).toString("base64url");
  await db.insert(passwordResets).values({
    userId: user.id,
    tokenHash: hashToken(token),
    expiresAt: new Date(Date.now() + 3600000),
  });

  return {
    developmentToken:
      !process.env.MAIL_HOST && process.env.NODE_ENV !== "production" ? token : undefined,
  };
}

export async function resetPassword(input: unknown, ip: string) {
  const data = resetSchema.parse(input);
  const tokenHash = hashToken(data.token);
  const db = await getDb();
  const passwordHash = await bcrypt.hash(data.password, 12);

  await db.transaction(async (tx) => {
    const [consumed] = await tx
      .update(passwordResets)
      .set({ usedAt: new Date() })
      .where(
        and(
          eq(passwordResets.tokenHash, tokenHash),
          gt(passwordResets.expiresAt, new Date()),
          isNull(passwordResets.usedAt),
        ),
      )
      .returning();

    if (!consumed) {
      throw new ApiError(400, "reset_invalid", "Ссылка недействительна или истекла");
    }

    await tx.update(users).set({ passwordHash }).where(eq(users.id, consumed.userId));
    await tx.delete(sessions).where(eq(sessions.userId, consumed.userId));
    await writeAudit(tx, {
      actorUserId: consumed.userId,
      action: "user.password_changed",
      entity: "user",
      entityId: consumed.userId,
      ip,
    });
  });
}

export async function updateProfile(userId: string, input: unknown) {
  const data = profileSchema.parse(input);
  const companyName = data.companyName !== undefined ? data.companyName.trim() || null : undefined;
  const taxId = data.taxId !== undefined ? data.taxId.trim() || null : undefined;
  const db = await getDb();
  const phone = await db.transaction(async (tx) => {
    const [user] = await tx
      .select({ phone: users.phone })
      .from(users)
      .where(eq(users.id, userId))
      .for("update");
    if (!user) throw new ApiError(404, "not_found", "Пользователь не найден");
    if (
      data.phone !== undefined &&
      (data.phone.trim() ? normalizePhone(data.phone) : null) !== user.phone
    )
      throw new ApiError(
        400,
        "contact_verification_required",
        "Для изменения телефона подтвердите номер кодом из SMS.",
      );
    await tx
      .update(customers)
      .set({
        fullName: data.fullName,
        ...(data.customerType ? { type: data.customerType } : {}),
        ...(companyName !== undefined ? { companyName } : {}),
        ...(taxId !== undefined ? { taxId } : {}),
      })
      .where(eq(customers.userId, userId));
    return user.phone;
  });
  return {
    phone,
    fullName: data.fullName,
    customerType: data.customerType,
    companyName: companyName ?? null,
    taxId: taxId ?? null,
  };
}
