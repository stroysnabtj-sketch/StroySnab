import { NextResponse } from "next/server";
import { getPublicProductsByIds } from "@/modules/catalog/service";
import { errorResponse } from "@/server/api-error";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const rawIds = url.searchParams.get("ids") ?? "";
    const includeAttributes = url.searchParams.get("attributes") === "1";
    const ids = rawIds
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 24);

    if (!ids.length) {
      return NextResponse.json({ items: [] }, { headers: { "Cache-Control": "no-store" } });
    }

    const items = await getPublicProductsByIds(ids, includeAttributes);
    return NextResponse.json({ items }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return errorResponse(error);
  }
}
