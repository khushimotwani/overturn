#!/usr/bin/env bun
import { readdir } from "node:fs/promises";
import { join, basename, extname } from "node:path";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

const FIXTURES_DIR = join(import.meta.dir, "..", "tests", "fixtures");

const PAGE_WIDTH = 612;
const PAGE_HEIGHT = 792;
const MARGIN = 54;
const FONT_SIZE = 10.5;
const LINE_HEIGHT = 13.5;
const MAX_CHARS_PER_LINE = 92;

function wrapLine(text: string, maxChars: number): string[] {
  if (text.length <= maxChars) return [text];
  const words = text.split(" ");
  const out: string[] = [];
  let cur = "";
  for (const w of words) {
    if (w.length > maxChars) {
      if (cur) { out.push(cur); cur = ""; }
      for (let i = 0; i < w.length; i += maxChars) {
        out.push(w.slice(i, i + maxChars));
      }
      continue;
    }
    const candidate = cur ? `${cur} ${w}` : w;
    if (candidate.length > maxChars) {
      out.push(cur);
      cur = w;
    } else {
      cur = candidate;
    }
  }
  if (cur) out.push(cur);
  return out;
}

function sanitize(s: string): string {
  // pdf-lib StandardFonts can only encode WinAnsi. Strip/replace unicode.
  return s
    .replace(/\u2014/g, "--")
    .replace(/\u2013/g, "-")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2026/g, "...")
    .replace(/\u00a7/g, "Section")
    .replace(/[^\x00-\xff]/g, "?");
}

async function textToPdf(text: string, title: string): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(title);
  pdf.setProducer("Overturn demo-pdf generator");
  pdf.setCreator("Overturn");
  const font = await pdf.embedFont(StandardFonts.Courier);

  const rawLines = text.replace(/\r\n/g, "\n").split("\n");
  const lines: string[] = [];
  for (const raw of rawLines) {
    const clean = sanitize(raw);
    const wrapped = wrapLine(clean, MAX_CHARS_PER_LINE);
    for (const w of wrapped) lines.push(w);
  }

  const usableHeight = PAGE_HEIGHT - MARGIN * 2;
  const linesPerPage = Math.floor(usableHeight / LINE_HEIGHT);

  let page = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  let y = PAGE_HEIGHT - MARGIN;
  let lineOnPage = 0;

  for (const line of lines) {
    if (lineOnPage >= linesPerPage) {
      page = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
      y = PAGE_HEIGHT - MARGIN;
      lineOnPage = 0;
    }
    page.drawText(line, {
      x: MARGIN,
      y,
      size: FONT_SIZE,
      font,
      color: rgb(0, 0, 0),
    });
    y -= LINE_HEIGHT;
    lineOnPage++;
  }

  return pdf.save();
}

async function main() {
  const entries = await readdir(FIXTURES_DIR);
  const txts = entries.filter((f) => f.endsWith(".txt"));
  if (txts.length === 0) {
    console.error("No .txt fixtures found in", FIXTURES_DIR);
    process.exit(1);
  }

  for (const name of txts) {
    const txtPath = join(FIXTURES_DIR, name);
    const pdfPath = join(FIXTURES_DIR, `${basename(name, extname(name))}.pdf`);
    const text = await Bun.file(txtPath).text();
    const bytes = await textToPdf(text, basename(name, extname(name)));
    await Bun.write(pdfPath, bytes);
    console.log(`wrote ${pdfPath} (${bytes.length} bytes)`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
