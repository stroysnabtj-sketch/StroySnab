import { z } from "zod";
import { requireCustomer } from "@/modules/auth/session";
import { previewEstimate, saveEstimate } from "@/modules/procurement/estimates";
import { ApiError, errorResponse } from "@/server/api-error";
import { boundedForm } from "@/server/bounded-form";
import { jsonResponse } from "@/server/json";
import { consumeRateLimit } from "@/server/rate-limit";
import { assertSameOrigin } from "@/server/security";
import { parseJsonBody } from "@/server/validation";

export const maxDuration = 75;

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(request);
    const user = await requireCustomer();
    const id = z.uuid().parse((await params).id);
    await consumeRateLimit(`estimate-import:${user.id}`, 15, 3600);
    const file = (await boundedForm(request)).get("file");
    if (!(file instanceof File)) throw new ApiError(400, "file_required", "Выберите файл");
    return jsonResponse(await previewEstimate(user.id, id, file));
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(request);
    const user = await requireCustomer();
    const id = z.uuid().parse((await params).id);
    await consumeRateLimit(`estimate-save:${user.id}`, 30, 3600);
    await saveEstimate(user.id, id, await parseJsonBody(request, 512 * 1024));
    return jsonResponse({ saved: true });
  } catch (error) {
    return errorResponse(error);
  }
}
