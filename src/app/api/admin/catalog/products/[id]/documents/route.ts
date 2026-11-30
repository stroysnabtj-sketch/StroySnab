import { requireUser } from "@/modules/auth/session";
import { parseProductDocumentRequest } from "@/modules/catalog/product-document-request";
import { saveProductDocument } from "@/modules/catalog/product-documents";
import { errorResponse } from "@/server/api-error";
import { requestIp } from "@/server/request";
import { assertSameOrigin } from "@/server/security";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(request);
    const actor = await requireUser("catalog:manage");
    const { id } = await params;
    const { metadata, file } = await parseProductDocumentRequest(request);
    const saved = await saveProductDocument(actor, id, null, metadata, file, requestIp(request));
    return Response.json(saved, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
