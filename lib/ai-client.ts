import type { ZodType, ZodTypeDef } from "zod";

export class AiConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AiConfigError";
  }
}

function stripJsonFences(raw: string): string {
  const trimmed = raw.trim();
  const match = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return match ? match[1].trim() : trimmed;
}

function delayMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function formatGeminiErrorMessage(status: number, rawBody: string): string {
  if (status === 503 || status === 502 || status === 504) {
    return "AI models are experiencing high demand right now. Please try again in a few seconds.";
  }
  if (status === 429) {
    return "AI rate limit reached temporarily. Please wait a few seconds and try again.";
  }
  if (status === 401 || status === 403) {
    return "AI API key was rejected or lacks permission. Check GEMINI_API_KEY in .env.local.";
  }
  try {
    const parsed = JSON.parse(rawBody) as { error?: { message?: string } };
    if (parsed.error?.message) {
      return `AI request failed (${status}): ${parsed.error.message.slice(0, 180)}`;
    }
  } catch {
    // plain text fallback below
  }
  return `AI request failed (${status}). Please try again.`;
}

async function callOpenAiJson(
  apiKey: string,
  systemPrompt: string,
  userPrompt: string,
  image?: { base64: string; mimeType: string }
): Promise<string> {
  const model = process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini";
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 24_000);

  const userContent = image
    ? [
        { type: "text", text: userPrompt },
        {
          type: "image_url",
          image_url: { url: `data:${image.mimeType};base64,${image.base64}` },
        },
      ]
    : userPrompt;

  try {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.3,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userContent },
        ],
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(formatGeminiErrorMessage(res.status, errText));
    }

    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = json.choices?.[0]?.message?.content;
    if (!content) {
      throw new Error("OpenAI returned an empty response.");
    }
    return content;
  } finally {
    clearTimeout(timer);
  }
}

const DEFAULT_GEMINI_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3-flash-preview",
  "gemini-flash-lite-latest",
  "gemini-3.1-flash-lite",
];

const RETRYABLE_STATUSES = new Set([404, 429, 500, 502, 503, 504]);

async function requestGeminiModel(
  apiKey: string,
  model: string,
  systemPrompt: string,
  userPrompt: string,
  image?: { base64: string; mimeType: string }
): Promise<Response> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), image ? 24_000 : 11_000);

  const userParts: Array<
    { text: string } | { inlineData: { mimeType: string; data: string } }
  > = [{ text: userPrompt }];
  if (image) {
    userParts.push({
      inlineData: { mimeType: image.mimeType, data: image.base64 },
    });
  }

  try {
    return await fetch(endpoint, {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: systemPrompt }],
        },
        contents: [
          {
            role: "user",
            parts: userParts,
          },
        ],
        generationConfig: {
          temperature: 0.3,
          responseMimeType: "application/json",
        },
      }),
    });
  } finally {
    clearTimeout(timer);
  }
}

async function callGeminiJson(
  apiKey: string,
  systemPrompt: string,
  userPrompt: string,
  image?: { base64: string; mimeType: string }
): Promise<string> {
  const customModel = process.env.GEMINI_MODEL?.trim();
  const candidates = customModel
    ? [customModel, ...DEFAULT_GEMINI_MODELS.filter((m) => m !== customModel)]
    : DEFAULT_GEMINI_MODELS;

  let res: Response | null = null;
  let lastStatus = 500;
  let lastErrText = "";

  for (let i = 0; i < candidates.length; i++) {
    const model = candidates[i];
    try {
      res = await requestGeminiModel(
        apiKey,
        model,
        systemPrompt,
        userPrompt,
        image
      );
      if (res.ok) {
        break;
      }

      lastStatus = res.status;
      lastErrText = await res.text().catch(() => "");

      // Transient overload / rate limit: brief retry on primary before falling back
      if (i === 0 && (res.status === 503 || res.status === 429)) {
        await delayMs(400);
        res = await requestGeminiModel(
          apiKey,
          model,
          systemPrompt,
          userPrompt,
          image
        );
        if (res.ok) {
          break;
        }
        lastStatus = res.status;
        lastErrText = await res.text().catch(() => "");
      }

      if (!RETRYABLE_STATUSES.has(res.status)) {
        throw new Error(formatGeminiErrorMessage(res.status, lastErrText));
      }
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        lastStatus = 504;
        lastErrText = "Request timed out";
        continue;
      }
      if (i === candidates.length - 1) {
        throw err;
      }
      if (err instanceof Error && err.message.startsWith("AI ")) {
        throw err;
      }
      lastStatus = 503;
      lastErrText = err instanceof Error ? err.message : "";
    }
  }

  if (!res || !res.ok) {
    throw new Error(formatGeminiErrorMessage(lastStatus, lastErrText));
  }

  const json = (await res.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
  };
  const content = json.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!content) {
    throw new Error("Gemini returned an empty response.");
  }
  return content;
}

/**
 * Execute a server-side LLM call using configured env key (OPENAI_API_KEY or GEMINI_API_KEY)
 * and strictly validate the parsed JSON response against the supplied Zod schema.
 */
export async function generateValidatedAiJson<T>(
  systemPrompt: string,
  userPrompt: string,
  schema: ZodType<T, ZodTypeDef, unknown>
): Promise<T> {
  const openAiKey = process.env.OPENAI_API_KEY?.trim();
  const geminiKey = process.env.GEMINI_API_KEY?.trim();

  if (!openAiKey && !geminiKey) {
    throw new AiConfigError(
      "AI API key not configured. Add OPENAI_API_KEY or GEMINI_API_KEY to .env.local to use AI generation."
    );
  }

  const rawContent = openAiKey
    ? await callOpenAiJson(openAiKey, systemPrompt, userPrompt)
    : await callGeminiJson(geminiKey!, systemPrompt, userPrompt);

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(stripJsonFences(rawContent));
  } catch {
    throw new Error("AI response was not valid JSON.");
  }

  const validated = schema.safeParse(parsedJson);
  if (!validated.success) {
    throw new Error(
      `AI response failed schema validation: ${
        validated.error.issues[0]?.message ?? "invalid shape"
      }`
    );
  }

  return validated.data;
}

/**
 * Multimodal image-to-JSON helper for converting uploaded invoice screenshots/designs.
 */
export async function generateValidatedAiVisionJson<T>(params: {
  systemPrompt: string;
  userPrompt: string;
  imageBase64: string;
  mimeType: string;
  schema: ZodType<T, ZodTypeDef, unknown>;
}): Promise<T> {
  const openAiKey = process.env.OPENAI_API_KEY?.trim();
  const geminiKey = process.env.GEMINI_API_KEY?.trim();

  if (!openAiKey && !geminiKey) {
    throw new AiConfigError(
      "AI API key not configured. Add OPENAI_API_KEY or GEMINI_API_KEY to convert invoice screenshots automatically."
    );
  }

  const image = { base64: params.imageBase64, mimeType: params.mimeType };
  const rawContent = openAiKey
    ? await callOpenAiJson(openAiKey, params.systemPrompt, params.userPrompt, image)
    : await callGeminiJson(geminiKey!, params.systemPrompt, params.userPrompt, image);

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(stripJsonFences(rawContent));
  } catch {
    throw new Error("AI vision response was not valid JSON.");
  }

  const validated = params.schema.safeParse(parsedJson);
  if (!validated.success) {
    throw new Error(
      `AI response failed schema validation: ${
        validated.error.issues[0]?.message ?? "invalid shape"
      }`
    );
  }

  return validated.data;
}
