import { PDFParse } from "pdf-parse";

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
