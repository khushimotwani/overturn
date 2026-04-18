import { pipeline } from "@xenova/transformers";
import type { FeatureExtractionPipeline } from "@xenova/transformers";

// Local sentence-transformers embedder. No API key, no network after first model download.
// Model: Xenova/all-MiniLM-L6-v2 (22MB, 384-dim, fast on CPU).
// Cached under ./node_modules/@xenova/transformers/.cache/ after first run.

const MODEL = "Xenova/all-MiniLM-L6-v2";
export const EMBEDDING_DIM = 384;

let embedder: FeatureExtractionPipeline | null = null;

async function getEmbedder(): Promise<FeatureExtractionPipeline> {
  if (embedder) return embedder;
  embedder = (await pipeline("feature-extraction", MODEL)) as FeatureExtractionPipeline;
  return embedder;
}

export async function embedText(text: string): Promise<number[]> {
  const model = await getEmbedder();
  const output = await model(text, { pooling: "mean", normalize: true });
  return Array.from(output.data as Float32Array);
}

export async function embedBatch(texts: string[]): Promise<number[][]> {
  const model = await getEmbedder();
  const out: number[][] = [];
  for (const t of texts) {
    const r = await model(t, { pooling: "mean", normalize: true });
    out.push(Array.from(r.data as Float32Array));
  }
  return out;
}

export function toPgVector(vec: number[]): string {
  return `[${vec.join(",")}]`;
}
