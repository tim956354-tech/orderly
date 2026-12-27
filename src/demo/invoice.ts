import { request } from "./request";
import type { Catalog } from "../Place";
export async function invoice(id: number) {
  const pdf = await import("pdfkit");
  const { default: PDFDocument } = pdf;
  const { default: helvetica } =
    await import("pdfkit/standard-fonts/Helvetica");
  // The browser build of PDFKit expects explicit font registration.
  if (
    !("registerStdFonts" in pdf) ||
    typeof pdf.registerStdFonts !== "function"
  )
    throw Error("Browser PDF fonts unavailable");
  pdf.registerStdFonts(helvetica);
  const c = (await request("catalog", undefined, "GET")) as Catalog;
  const sales = (await request("sales", undefined, "GET")) as {
    id: number;
    customerId: number;
    created: string;
    status: string;
    lines: { name: string; price: number; quantity: number }[];
    total: number;
    percent: number;
  }[];
  const sale = sales.find((o) => o.id === id)!,
    customer = c.customers.find((i) => i.id === sale.customerId)!;
  const doc = new PDFDocument({ margin: 48 }),
    data: BlobPart[] = [];
  doc.on("data", (bytes: Uint8Array) => data.push(new Uint8Array(bytes)));
  doc.on("end", () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(data, { type: "application/pdf" }));
    a.download = "invoice-" + id + ".pdf";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  });
  doc
    .fontSize(24)
    .text(c.store.name)
    .fontSize(11)
    .text(c.store.email)
    .moveDown(2);
  doc
    .fontSize(20)
    .text("Invoice #" + id)
    .fontSize(12)
    .text(sale.created.slice(0, 10) + " / " + sale.status)
    .moveDown()
    .text(customer.name)
    .text(customer.email)
    .moveDown(2);
  sale.lines.forEach((l) =>
    doc.text(
      l.quantity +
        " x " +
        l.name +
        "   $" +
        ((l.quantity * l.price) / 100).toFixed(2),
    ),
  );
  doc
    .moveDown()
    .text("Discount " + sale.percent + "%")
    .fontSize(18)
    .text("Total USD " + (sale.total / 100).toFixed(2));
  doc.moveDown().fontSize(10).text("Portfolio demo. No payment is due.");
  doc.end();
}
