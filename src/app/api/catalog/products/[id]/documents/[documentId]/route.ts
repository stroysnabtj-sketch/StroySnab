import { requireUser } from "@/modules/auth/session";
import { downloadProductDocument } from "@/modules/catalog/product-documents";
import { errorResponse } from "@/server/api-error";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string; documentId: string }> },
) {
  try {
    const preview = new URL(request.url).searchParams.get("preview") === "1";
    const actor = await requireUser(preview ? "catalog:manage" : undefined);
    const { id, documentId } = await params;
    const file = await downloadProductDocument(actor, id, documentId, preview);
    return new Response(new Uint8Array(file.bytes), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="document.pdf"; filename*=UTF-8''${encodeURIComponent(file.name)}`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
