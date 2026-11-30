import { NextResponse } from "next/server";
import { requireCustomer } from "@/modules/auth/session";
import { updateProject } from "@/modules/procurement/projects";
import { errorResponse } from "@/server/api-error";
import { assertSameOrigin } from "@/server/security";
import { parseJsonBody } from "@/server/validation";

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(request);
    const user = await requireCustomer();
    const { id } = await params;
    return NextResponse.json(await updateProject(user.id, id, await parseJsonBody(request, 4096)));
  } catch (error) {
    return errorResponse(error);
  }
}
