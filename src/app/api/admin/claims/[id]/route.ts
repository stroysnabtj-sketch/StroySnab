import { requireUser } from "@/modules/auth/session";
import { changeOrderClaim } from "@/modules/orders/claims";
import { errorResponse } from "@/server/api-error";
import { jsonResponse } from "@/server/json";
import { assertSameOrigin } from "@/server/security";
import { parseJsonBody } from "@/server/validation";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(request);
    const actor = await requireUser("orders:manage");
    const result = await changeOrderClaim(actor, (await params).id, await parseJsonBody(request));
    return jsonResponse(result);
  } catch (error) {
    return errorResponse(error);
  }
}
