import { boundedForm } from "@/server/bounded-form";
import { PRODUCT_DOCUMENT_MAX_BYTES } from "./product-documents";

export async function parseProductDocumentRequest(request: Request) {
  const form = await boundedForm(request, PRODUCT_DOCUMENT_MAX_BYTES + 1024 * 1024);
  const file = form.get("file");
  return {
    metadata: {
      type: form.get("type"),
      number: form.get("number"),
      validFrom: form.get("validFrom"),
      validUntil: form.get("validUntil"),
      certifyingBody: form.get("certifyingBody"),
    },
    file: file instanceof File && file.name ? file : undefined,
  };
}
