import { PDFParse } from "pdf-parse";
import { PDFDocument, StandardFonts, rgb, type PDFFont } from "pdf-lib";

// Extract text from PDF. Used by Watcher for email attachments and denial PDFs.
export async function extractPdfText(pdfPath: string): Promise<string> {
  const file = Bun.file(pdfPath);
  const bytes = new Uint8Array(await file.arrayBuffer());
  return extractPdfBuffer(bytes);
}

export async function extractPdfBuffer(data: Uint8Array | Buffer): Promise<string> {
  const parser = new PDFParse({ data });
  const result = await parser.getText();
  return result.text;
}

function toWinAnsi(s: string): string {
  return s
    .replace(/\u2011/g, "-")
    .replace(/\u2013/g, "-")
    .replace(/\u2014/g, "--")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/\u2026/g, "...")
    .replace(/\u00a0/g, " ")
    .replace(/\u2022/g, "*")
    .replace(/[^\x00-\xff]/g, "?");
}

// Render plain appeal text into a simple multi-page Letter-sized PDF.
// Used for fax providers (Sinch, Phaxio) that only accept PDF input.
export async function renderAppealPdf(text: string, title = "Appeal"): Promise<Uint8Array> {
  text = toWinAnsi(text);
  title = toWinAnsi(title);
  const pdf = await PDFDocument.create();
  pdf.setTitle(title);
  const font = await pdf.embedFont(StandardFonts.TimesRoman);
  const bold = await pdf.embedFont(StandardFonts.TimesRomanBold);

  const pageWidth = 612;
  const pageHeight = 792;
  const margin = 54;
  const fontSize = 11;
  const lineHeight = fontSize * 1.35;
  const maxWidth = pageWidth - margin * 2;

  let page = pdf.addPage([pageWidth, pageHeight]);
  let y = pageHeight - margin;

  page.drawText(title, { x: margin, y, size: 14, font: bold, color: rgb(0, 0, 0) });
  y -= lineHeight * 2;

  for (const para of text.replace(/\r\n/g, "\n").split(/\n/)) {
    if (para.trim() === "") {
      y -= lineHeight;
      continue;
    }
    for (const line of wrap(para, font, fontSize, maxWidth)) {
      if (y < margin + lineHeight) {
        page = pdf.addPage([pageWidth, pageHeight]);
        y = pageHeight - margin;
      }
      page.drawText(line, { x: margin, y, size: fontSize, font, color: rgb(0, 0, 0) });
      y -= lineHeight;
    }
  }

  return pdf.save();
}

function wrap(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const w of text.split(/\s+/)) {
    const trial = line ? `${line} ${w}` : w;
    if (font.widthOfTextAtSize(trial, size) > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = trial;
    }
  }
  if (line) lines.push(line);
  return lines;
}
