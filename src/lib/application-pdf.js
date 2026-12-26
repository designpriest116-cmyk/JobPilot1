import boldUrl from "@/assets/fonts/NotoSans-Bold.ttf?url";
import regularUrl from "@/assets/fonts/NotoSans-Regular.ttf?url";

// PDFs for an application, drawn in the browser from the text the user approved. Noto Sans is
// embedded because the built-in PDF fonts cannot draw ₦ or names such as Ọlá and Ṣadé.

const MARGIN = 50;
const PAGE = { width: 595.28, height: 841.89 };

let fonts;
const loadFont = async (url) => {
  const response = await fetch(url);
  if (!response.ok) throw new Error("The PDF font could not be loaded.");
  const bytes = new Uint8Array(await response.arrayBuffer());
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
};
const loadFonts = () => {
  fonts ??= Promise.all([loadFont(regularUrl), loadFont(boldUrl)]).catch((error) => {
    fonts = undefined; // a dropped connection must not break every later attempt
    throw error;
  });
  return fonts;
};

// Characters the embedded font has no drawing for, such as emoji, Arabic or Chinese.
export const unprintable = (text) => [
  ...new Set(
    String(text || "").match(
      /[^\n\r\t\u0020-\u058f\u1d00-\u1fff\u2000-\u206f\u2070-\u209f\u20a0-\u20bf\u2100-\u214f\u2212]/gu,
    ) || [],
  ),
];

async function createDocument() {
  const [{ jsPDF }, [regular, bold]] = await Promise.all([import("jspdf"), loadFonts()]);
  const doc = new jsPDF({ unit: "pt", format: "a4", compress: true });
  doc.addFileToVFS("NotoSans-Regular.ttf", regular);
  doc.addFont("NotoSans-Regular.ttf", "Noto", "normal");
  doc.addFileToVFS("NotoSans-Bold.ttf", bold);
  doc.addFont("NotoSans-Bold.ttf", "Noto", "bold");

  let y = MARGIN;
  const space = (height) => {
    if (y + height <= PAGE.height - MARGIN) return;
    doc.addPage();
    y = MARGIN;
  };
  const write = (text, { size = 10, style = "normal", indent = 0, color = 30, bullet = false, keep = 0 } = {}) => {
    doc.setFont("Noto", style).setFontSize(size).setTextColor(color);
    const height = size * 1.42;
    const lines = doc.splitTextToSize(text.normalize("NFC"), PAGE.width - MARGIN * 2 - indent);
    space(height * (keep ? lines.length : 1) + keep);
    lines.forEach((line, index) => {
      space(height);
      if (bullet && index === 0) doc.text("•", MARGIN + indent - 10, y + size);
      doc.text(line, MARGIN + indent, y + size);
      y += height;
    });
  };
  return {
    write,
    gap: (height) => {
      y += height;
    },
    rule: () => {
      doc.setDrawColor(190).line(MARGIN, y + 2, PAGE.width - MARGIN, y + 2);
      y += 7;
    },
    base64: () => doc.output("datauristring").split("base64,")[1],
  };
}

export async function cvPdf(text) {
  const doc = await createDocument();
  let inHeader = true;
  let first = true;
  for (const raw of String(text || "").split("\n")) {
    const line = raw.trim();
    if (!line) {
      doc.gap(4);
    } else if (line.startsWith("### ")) {
      const [title, ...rest] = line.slice(4).split("|").map((part) => part.trim()).filter(Boolean);
      doc.gap(4);
      doc.write(title || "", { style: "bold", size: 10.5, keep: 30 });
      if (rest.length) doc.write(rest.join("  ·  "), { size: 9.5, color: 90 });
    } else if (line.startsWith("## ")) {
      inHeader = false;
      doc.gap(6);
      doc.write(line.slice(3), { style: "bold", size: 12, keep: 45 });
      doc.rule();
    } else if (/^[-•]\s/.test(line)) {
      doc.write(line.slice(1).trim(), { indent: 14, bullet: true });
    } else if (first && inHeader) {
      doc.write(line, { style: "bold", size: 19 });
    } else {
      doc.write(line, inHeader ? { size: 9.5, color: 90 } : {});
    }
    if (line) first = false;
  }
  return doc.base64();
}

export async function letterPdf(letter, header = "") {
  const doc = await createDocument();
  const [name, ...contact] = header.split("\n");
  if (name) doc.write(name, { style: "bold", size: 15 });
  contact.filter(Boolean).forEach((line) => doc.write(line, { size: 9.5, color: 90 }));
  doc.gap(18);
  for (const line of String(letter || "").split("\n")) {
    if (line.trim()) doc.write(line.trim(), { size: 10.5 });
    else doc.gap(9);
  }
  return doc.base64();
}

export function savePdf(base64, filename) {
  const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
  const link = Object.assign(document.createElement("a"), { href: url, download: filename });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
