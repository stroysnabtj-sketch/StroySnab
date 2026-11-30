export type SmsTransport = {
  retrySafe?: boolean;
  supportedEvents?: string[];
  send(message: {
    recipient: string;
    body: string;
    idempotencyKey: string;
    event?: string;
    audience?: string;
    orderNumber?: string;
    statusLabel?: string;
    attachments?: Array<{ filename: string; content: string }>;
  }): Promise<{ providerMessageId: string }>;
};

/** Separate from AUTH_SMS_*; explicit activation is required, never enabled by default. */
export function configuredNotificationTransport(
  env: Record<string, string | undefined> = process.env,
): SmsTransport | null {
  if (
    env.NOTIFICATIONS_SMS_ENABLED !== "true" ||
    !env.NOTIFICATIONS_SMS_SEND_URL ||
    !env.NOTIFICATIONS_SMS_SEND_TOKEN ||
    !env.NOTIFICATIONS_SMS_SENDER
  )
    return null;
  let endpoint: URL;
  try {
    endpoint = new URL(env.NOTIFICATIONS_SMS_SEND_URL);
  } catch {
    return null;
  }
  if (endpoint.protocol !== "https:" || endpoint.username || endpoint.password) return null;
  const token = env.NOTIFICATIONS_SMS_SEND_TOKEN;
  const sender = env.NOTIFICATIONS_SMS_SENDER;
  const payom = env.NOTIFICATIONS_SMS_PROVIDER === "payom";
  const orderTemplate = env.NOTIFICATIONS_SMS_ORDER_TEMPLATE_ID;
  const adminTemplate = env.NOTIFICATIONS_SMS_ADMIN_TEMPLATE_ID;
  const requestTemplate = env.NOTIFICATIONS_SMS_REQUEST_TEMPLATE_ID;
  if (payom && (!orderTemplate || !adminTemplate)) return null;
  return {
    retrySafe: !payom,
    ...(payom
      ? {
          supportedEvents: [
            "ORDER_CREATED",
            "ORDER_CONFIRMED",
            "ORDER_DISPATCHED",
            "ORDER_DELIVERED",
            "ORDER_CANCELLED",
            "PAYMENT_CONFIRMED",
            "QUOTE_READY",
            "REQUEST_RECEIVED",
          ],
        }
      : {}),
    async send(message) {
      const admin = message.audience === "admin" && message.event === "ORDER_CREATED";
      const requestEvent = ["QUOTE_READY", "REQUEST_RECEIVED"].includes(message.event ?? "");
      const templateId = admin ? adminTemplate : requestEvent ? requestTemplate : orderTemplate;
      if (
        payom &&
        (!templateId ||
          !message.orderNumber ||
          (!admin && (!message.statusLabel || message.audience !== "customer")))
      )
        throw new Error("unsupported_notification_template");
      // Payom's typed number variable accepts digits, not our document prefixes.
      const number = message.orderNumber?.match(/^(?:(?:ORD|RFQ|QUO)-)?([0-9]+)$/)?.[1];
      if (payom && !number) throw new Error("unsupported_notification_template");
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          "Idempotency-Key": message.idempotencyKey,
        },
        body: JSON.stringify(
          payom
            ? {
                telephone: message.recipient,
                templateMessage: {
                  templateId,
                  variables: admin
                    ? { "number-1": number }
                    : { "number-1": number, "text-1": message.statusLabel },
                },
                senderName: sender,
                type: "SMS",
              }
            : {
                sender,
                recipient: message.recipient,
                text: message.body,
                idempotencyKey: message.idempotencyKey,
              },
        ),
        signal: AbortSignal.timeout(10000),
        redirect: "error",
        cache: "no-store",
      });
      if (!response.ok) {
        const error = await response.json().catch(() => null);
        if (
          payom &&
          response.status === 422 &&
          Array.isArray(error?.violations) &&
          error.violations.some(
            (v: { propertyPath?: string; message?: string }) =>
              /^templateMessage\.variables\[(order|status|number-1|text-1)\]$/.test(
                v.propertyPath ?? "",
              ) && /запрещена/i.test(v.message ?? ""),
          )
        )
          throw new Error("sms_template_variables_forbidden");
        throw new Error("provider_send_failed");
      }
      const result = await response.json();
      if (payom) {
        const id = typeof result === "string" ? result : result?.id;
        if (response.status !== 201 || typeof id !== "string" || !id.trim() || id.length > 200)
          throw new Error("provider_send_failed");
        return { providerMessageId: id };
      }
      if (
        result.accepted !== true ||
        typeof result.messageId !== "string" ||
        !result.messageId ||
        result.messageId.length > 200
      )
        throw new Error("provider_send_failed");
      return { providerMessageId: result.messageId };
    },
  };
}

export function configuredNotificationEmail(
  env: Record<string, string | undefined> = process.env,
): SmsTransport | null {
  const token = env.NOTIFICATIONS_RESEND_API_KEY;
  const from = env.NOTIFICATIONS_EMAIL_FROM;
  if (env.NOTIFICATIONS_EMAIL_ENABLED !== "true" || !token || !from) return null;
  return {
    async send(message) {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          "Idempotency-Key": message.idempotencyKey,
        },
        body: JSON.stringify({
          from,
          to: [message.recipient],
          subject:
            message.event === "QUOTE_READY"
              ? "Коммерческое предложение StroySnab"
              : message.event === "QUOTE_RESULT"
                ? "Результат подбора материалов StroySnab"
                : message.event === "REQUEST_RECEIVED"
                  ? "Заявка принята — StroySnab"
                  : message.event === "ORDER_DELIVERY_REMINDER"
                    ? "Напоминание о доставке StroySnab"
                    : "Статус заказа StroySnab",
          text: message.body,
          ...(message.attachments?.length ? { attachments: message.attachments } : {}),
        }),
        signal: AbortSignal.timeout(10000),
        redirect: "error",
        cache: "no-store",
      });
      if (!response.ok) throw new Error("provider_send_failed");
      const result = await response.json();
      if (typeof result.id !== "string" || !result.id || result.id.length > 200)
        throw new Error("provider_send_failed");
      return { providerMessageId: result.id };
    },
  };
}
