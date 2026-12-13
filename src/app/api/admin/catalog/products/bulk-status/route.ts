import { NextResponse } from "next/server";
import { requireUser } from "@/modules/auth/session";
import { changeProductPublication } from "@/modules/catalog/admin-service";
import { errorResponse } from "@/server/api-error";
import { requestIp } from "@/server/request";
import { assertSameOrigin } from "@/server/security";
import { parseJsonBody } from "@/server/validation";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    await requireUser("catalog:manage");
    const actor = await requireUser("catalog:moderate");
    const data = await parseJsonBody<unknown>(request);
    return NextResponse.json(await changeProductPublication(actor, data, requestIp(request)));
  } catch (error) {
    return errorResponse(error);
  }
}
