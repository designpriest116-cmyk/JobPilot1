import { jsPDF } from "jspdf";

export function downloadTextAsPdf(filename, title, body) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const margin = 56;
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const maxWidth = pageWidth - margin * 2;
  let y = margin;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.text(title || "Document", margin, y);
  y += 26;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10.5);

  const paragraphs = String(body || "").split("\n");
  paragraphs.forEach((paragraph) => {
    const lines = doc.splitTextToSize(paragraph || " ", maxWidth);
    lines.forEach((line) => {
      if (y > pageHeight - margin) {
        doc.addPage();
        y = margin;
      }
      doc.text(line, margin, y);
      y += 15;
    });
  });

  doc.save(filename);
}