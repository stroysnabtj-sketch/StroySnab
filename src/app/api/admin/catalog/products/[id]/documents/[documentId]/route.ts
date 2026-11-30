import { requireUser } from "@/modules/auth/session";
import { parseProductDocumentRequest } from "@/modules/catalog/product-document-request";
import { removeProductDocument, saveProductDocument } from "@/modules/catalog/product-documents";
import { errorResponse } from "@/server/api-error";
import { requestIp } from "@/server/request";
import { assertSameOrigin } from "@/server/security";

type Context = { params: Promise<{ id: string; documentId: string }> };

export async function PUT(request: Request, { params }: Context) {
  try {
    assertSameOrigin(request);
    const actor = await requireUser("catalog:manage");
    const { id, documentId } = await params;
    const { metadata, file } = await parseProductDocumentRequest(request);
    const saved = await saveProductDocument(actor, id, documentId, metadata, file, requestIp(request));
    return Response.json(saved);
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(request: Request, { params }: Context) {
  try {
    assertSameOrigin(request);
    const actor = await requireUser("catalog:manage");
    const { id, documentId } = await params;
    await removeProductDocument(actor, id, documentId, requestIp(request));
    return new Response(null, { status: 204 });
  } catch (error) {
    return errorResponse(error);
  }
}
