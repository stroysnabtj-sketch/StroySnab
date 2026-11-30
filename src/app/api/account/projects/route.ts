import { NextResponse } from "next/server";
import { requireUser } from "@/modules/auth/session";
import { createProject } from "@/modules/procurement/projects";
import { ApiError, errorResponse } from "@/server/api-error";
import { assertSameOrigin } from "@/server/security";
import { parseJsonBody } from "@/server/validation";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireUser();
    if (user.role !== "CUSTOMER") throw new ApiError(403, "forbidden", "Недостаточно прав");
    return NextResponse.json(await createProject(user.id, await parseJsonBody(request, 4096)), {
      status: 201,
    });
  } catch (error) {
    return errorResponse(error);
  }
}
