import { requireCustomer } from "@/modules/auth/session";
import { MAX_CLAIM_PHOTO_BYTES, MAX_CLAIM_PHOTOS } from "@/modules/orders/claim-status";
import { createOrderClaim } from "@/modules/orders/claims";
import { errorResponse } from "@/server/api-error";
import { boundedForm } from "@/server/bounded-form";
import { jsonResponse } from "@/server/json";
import { assertSameOrigin } from "@/server/security";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(request);
    const actor = await requireCustomer();
    const form = await boundedForm(request, MAX_CLAIM_PHOTOS * MAX_CLAIM_PHOTO_BYTES + 64 * 1024);
    const result = await createOrderClaim(actor, (await params).id, form);
    return jsonResponse(result, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
