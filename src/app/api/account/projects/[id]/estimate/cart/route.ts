import { z } from "zod";
import { requireCustomer } from "@/modules/auth/session";
import { fillCustomerCart } from "@/modules/cart/service";
import { getEstimateReport } from "@/modules/procurement/estimates";
import { ApiError, errorResponse } from "@/server/api-error";
import { jsonResponse } from "@/server/json";
import { assertSameOrigin } from "@/server/security";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(request);
    const user = await requireCustomer();
    const id = z.uuid().parse((await params).id);
    const report = await getEstimateReport(user.id, id);
    if (!report) throw new ApiError(404, "estimate_not_found", "Смета не найдена");
    await fillCustomerCart(
      user.id,
      report.lines.flatMap((line) =>
        line.offerId && !line.duplicate ? [{ offerId: line.offerId, qty: line.quantity }] : [],
      ),
    );
    return jsonResponse({ checkout: `/checkout?projectId=${id}` });
  } catch (error) {
    return errorResponse(error);
  }
}
