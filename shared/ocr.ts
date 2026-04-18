import Anthropic from "@anthropic-ai/sdk";
import { config } from "./config";

// Vision-based OCR via Claude Haiku 4.5.
// Used by Watcher for USPS Informed Delivery scans, image-based denial letters.

interface OcrOptions {
  prompt?: string;
}

const DEFAULT_PROMPT =
  "Extract ALL text from this image verbatim. Preserve line breaks and structure. Return plain text only, no commentary.";

export async function ocrImage(imagePath: string, options: OcrOptions = {}): Promise<string> {
  const file = Bun.file(imagePath);
  const bytes = await file.arrayBuffer();
  return ocrBuffer(Buffer.from(bytes), imagePath, options);
}

export async function ocrBuffer(
  buffer: Buffer,
  filename: string,
  options: OcrOptions = {},
): Promise<string> {
  if (!config.ANTHROPIC_API_KEY) {
    throw new Error("ANTHROPIC_API_KEY required for OCR. Set it in .env.");
  }

  const prompt = options.prompt ?? DEFAULT_PROMPT;
  const mime = inferMime(filename);

  const anthropic = new Anthropic({ apiKey: config.ANTHROPIC_API_KEY });

  const response = await anthropic.messages.create({
    model: "claude-haiku-4-5-20251001",
    max_tokens: 4096,
    messages: [
      {
        role: "user",
        content: [
          {
            type: "image",
            source: {
              type: "base64",
              media_type: mime,
              data: buffer.toString("base64"),
            },
          },
          { type: "text", text: prompt },
        ],
      },
    ],
  });

  return response.content
    .filter((block): block is Anthropic.TextBlock => block.type === "text")
    .map((block) => block.text)
    .join("");
}

function inferMime(filename: string): "image/jpeg" | "image/png" | "image/gif" | "image/webp" {
  const ext = filename.toLowerCase().split(".").pop();
  if (ext === "png") return "image/png";
  if (ext === "webp") return "image/webp";
  if (ext === "gif") return "image/gif";
  return "image/jpeg";
}
