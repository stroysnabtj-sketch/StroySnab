import { NextResponse } from "next/server";
import { z } from "zod";
import { getLocale } from "@/i18n/server";
import { requestContactCode, verifyContactCode } from "@/modules/auth/contact-code";
import { requireCustomer } from "@/modules/auth/session";
import { errorResponse } from "@/server/api-error";
import { boundedJson } from "@/server/bounded-json";
import { consumeRateLimit } from "@/server/rate-limit";
import { requestIp } from "@/server/request";
import { assertSameOrigin } from "@/server/security";

const inputSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("send"),
    channel: z.enum(["email", "sms"]),
    identifier: z.string().trim().min(3).max(254),
  }),
  z.object({
    action: z.literal("verify"),
    challengeId: z.uuid(),
    code: z.string().regex(/^\d{6}$/),
  }),
]);

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireCustomer();
    const ip = requestIp(request);
    const input = inputSchema.parse(await boundedJson(request, 4096));
    if (input.action === "verify") {
      await consumeRateLimit(`contact-code-verify-ip:${ip}`, 30, 900);
      await verifyContactCode(input, ip, "", user.id);
      return new NextResponse(null, { status: 204 });
    }
    await consumeRateLimit(`contact-code-send-ip:${ip}`, 10, 3600);
    await consumeRateLimit(`contact-link-account:${user.id}`, 10, 3600);
    if (input.channel === "sms") await consumeRateLimit("contact-code-sms-budget", 100, 86400);
    const challenge = await requestContactCode(
      { ...input, purpose: "link" },
      ip,
      undefined,
      undefined,
      await getLocale(),
      user.id,
    );
    return NextResponse.json(challenge, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return errorResponse(error);
  }
}
