import path from "node:path";
import PDFDocument from "pdfkit";
import { z } from "zod";
import { requireCustomer } from "@/modules/auth/session";
import { getEstimateReport } from "@/modules/procurement/estimates";
import { formatTJS } from "@/modules/system/money";
import { ApiError, errorResponse } from "@/server/api-error";
import { getTranslator } from "@/i18n/server";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireCustomer();
    const id = z.uuid().parse((await params).id);
    const [report, tr] = await Promise.all([getEstimateReport(user.id, id), getTranslator()]);
    if (!report) throw new ApiError(404, "estimate_not_found", "Смета не найдена");
    const doc = new PDFDocument({
      size: "A4",
      margin: 40,
      font: path.join(process.cwd(), "assets/fonts/CourierNew.ttf"),
      info: { Title: tr("Смета и фактические расходы"), Author: "Stroysnab.tj" },
    });
    const chunks: Buffer[] = [];
    const done = new Promise<Buffer>((resolve, reject) => {
      doc.on("data", (chunk: Buffer) => chunks.push(chunk));
      doc.on("end", () => resolve(Buffer.concat(chunks)));
      doc.on("error", reject);
    });
    doc.fillColor("#12335b").fontSize(11).text("STROYSNAB.TJ").moveDown();
    doc.fontSize(19).text(tr("Смета и фактические расходы"));
    doc.fontSize(13).text(report.name).moveDown();
    doc.fontSize(10).text(report.filename);
    doc.text(`${tr("Всего по смете")}  ${formatTJS(report.planned)}`);
    if (report.covered) {
      doc.text(`${tr("Разница по доставленному объёму")}  ${formatTJS(report.difference)}`);
      doc.text(`${tr("Сопоставлено позиций")}  ${report.covered}/${report.lines.length}`);
    }
    doc.moveDown();
    report.lines.forEach((line, index) => {
      if (doc.y > doc.page.height - doc.page.margins.bottom - 110) doc.addPage();
      doc.fontSize(11).text(`${index + 1}. ${line.name} · ${line.quantity} ${line.unit}`);
      doc.fontSize(9).text(`${tr("По смете")}  ${formatTJS(line.planned)}`);
      if (line.actual === null || line.comparable === null || line.difference === null) {
        doc.text(
          tr(
            line.duplicate
              ? "Повтор в смете"
              : line.productId
                ? "Ожидает поставки"
                : "Товар не сопоставлен",
          ),
        );
      } else {
        doc.text(`${tr("Смета на доставленный объём")}  ${formatTJS(line.comparable)}`);
        doc.text(
          `${tr("Факт")}  ${formatTJS(line.actual)}  ·  ${tr("Разница")}  ${formatTJS(line.difference)}`,
        );
      }
      doc.moveDown(0.6);
    });
    doc.end();
    return new Response(new Uint8Array(await done), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": 'attachment; filename="stroysnab-estimate.pdf"',
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
