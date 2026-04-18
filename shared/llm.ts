import Anthropic from "@anthropic-ai/sdk";
import type { z } from "zod";
import { config } from "./config";

type LLMModel = "k2-think-v2" | "claude-sonnet";

interface CompletionOptions<T extends z.ZodType> {
  prompt: string;
  systemPrompt?: string;
  schema?: T;
  model?: LLMModel;
  temperature?: number;
  maxTokens?: number;
}

interface CompletionResult<T> {
  content: T;
  rawText: string;
  model: string;
  tokensUsed: { input: number; output: number };
}

async function callK2(
  prompt: string,
  systemPrompt?: string,
  temperature = 0.3,
  maxTokens = 4096,
): Promise<{ text: string; tokensUsed: { input: number; output: number } }> {
  const response = await fetch(`${config.K2_API_URL}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${config.K2_API_KEY}`,
    },
    body: JSON.stringify({
      model: "MBZUAI-IFM/K2-Think-v2",
      messages: [
        ...(systemPrompt ? [{ role: "system", content: systemPrompt }] : []),
        { role: "user", content: prompt },
      ],
      temperature,
      max_tokens: maxTokens,
      stream: false,
    }),
    signal: AbortSignal.timeout(120_000),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`K2 API error (${response.status}): ${body}`);
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
    usage?: { prompt_tokens?: number; completion_tokens?: number };
  };

  const raw = data.choices?.[0]?.message?.content ?? "";

  return {
    text: stripReasoningTrace(raw),
    tokensUsed: {
      input: data.usage?.prompt_tokens ?? 0,
      output: data.usage?.completion_tokens ?? 0,
    },
  };
}

// K2 Think V2 is a reasoning model — responses contain a chain-of-thought
// wrapped in <think>...</think> followed by the final answer. Strip the trace
// so downstream JSON parsing + prompts see only the final output.
export function stripReasoningTrace(text: string): string {
  if (!text) return text;
  // Remove fully-balanced <think>...</think> blocks first.
  let out = text.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
  // Some variants omit the opener and emit raw reasoning then `</think>\n<answer>`.
  const closer = out.lastIndexOf("</think>");
  if (closer !== -1) {
    out = out.slice(closer + "</think>".length).trim();
  }
  return out;
}

async function callClaude(
  prompt: string,
  systemPrompt?: string,
  temperature = 0.3,
  maxTokens = 4096,
): Promise<{ text: string; tokensUsed: { input: number; output: number } }> {
  if (!config.ANTHROPIC_API_KEY) {
    throw new Error(
      "ANTHROPIC_API_KEY not set — cannot use Claude as backup. Set it in .env or switch to k2-think-v2.",
    );
  }

  const anthropic = new Anthropic({ apiKey: config.ANTHROPIC_API_KEY });

  const response = await anthropic.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: maxTokens,
    temperature,
    ...(systemPrompt ? { system: systemPrompt } : {}),
    messages: [{ role: "user", content: prompt }],
  });

  const text = response.content
    .filter((block): block is Anthropic.TextBlock => block.type === "text")
    .map((block) => block.text)
    .join("");

  return {
    text,
    tokensUsed: {
      input: response.usage.input_tokens,
      output: response.usage.output_tokens,
    },
  };
}

export async function complete<T extends z.ZodType>(
  options: CompletionOptions<T>,
): Promise<CompletionResult<z.infer<T>>> {
  const { prompt, systemPrompt, schema, model = "k2-think-v2", temperature, maxTokens } = options;

  // Add JSON instruction if schema provided
  const finalPrompt = schema
    ? `${prompt}\n\nRespond with valid JSON only. No markdown, no explanation, just the JSON object.`
    : prompt;

  let result: { text: string; tokensUsed: { input: number; output: number } };

  try {
    result =
      model === "k2-think-v2"
        ? await callK2(finalPrompt, systemPrompt, temperature, maxTokens)
        : await callClaude(finalPrompt, systemPrompt, temperature, maxTokens);
  } catch (err) {
    // Fallback to Claude if K2 fails and we have the key
    if (model === "k2-think-v2" && config.ANTHROPIC_API_KEY) {
      console.warn("[llm] K2 failed, falling back to Claude:", (err as Error).message);
      result = await callClaude(finalPrompt, systemPrompt, temperature, maxTokens);
    } else {
      throw err;
    }
  }

  let content: z.infer<T>;

  if (schema) {
    // Extract JSON from response (handle markdown code blocks)
    let jsonText = result.text.trim();
    const jsonMatch = jsonText.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (jsonMatch?.[1]) {
      jsonText = jsonMatch[1].trim();
    }

    const parsed = schema.safeParse(JSON.parse(jsonText));
    if (!parsed.success) {
      throw new Error(
        `LLM response did not match schema: ${parsed.error.message}\nRaw: ${result.text.slice(0, 500)}`,
      );
    }
    content = parsed.data;
  } else {
    content = result.text as z.infer<T>;
  }

  return {
    content,
    rawText: result.text,
    model: model === "k2-think-v2" ? "k2-think-v2" : "claude-sonnet-4-6",
    tokensUsed: result.tokensUsed,
  };
}
