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

async function callOpenAiJson(
  apiKey: string,
  systemPrompt: string,
  userPrompt: string
): Promise<string> {
  const model = process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini";
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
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
        { role: "user", content: userPrompt },
      ],
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(
      `OpenAI request failed (${res.status}): ${errText.slice(0, 200)}`
    );
  }

  const json = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = json.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error("OpenAI returned an empty response.");
  }
  return content;
}

const DEFAULT_GEMINI_MODELS = ["gemini-3.5-flash-lite", "gemini-2.5-flash"];

async function requestGeminiModel(
  apiKey: string,
  model: string,
  systemPrompt: string,
  userPrompt: string
): Promise<Response> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent`;

  return fetch(endpoint, {
    method: "POST",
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
          parts: [{ text: userPrompt }],
        },
      ],
      generationConfig: {
        temperature: 0.3,
        responseMimeType: "application/json",
      },
    }),
  });
}

async function callGeminiJson(
  apiKey: string,
  systemPrompt: string,
  userPrompt: string
): Promise<string> {
  const customModel = process.env.GEMINI_MODEL?.trim();
  const candidates = customModel ? [customModel] : DEFAULT_GEMINI_MODELS;

  let res: Response | null = null;
  let lastErrText = "";

  for (const model of candidates) {
    res = await requestGeminiModel(apiKey, model, systemPrompt, userPrompt);
    if (res.ok) {
      break;
    }
    lastErrText = await res.text().catch(() => "");
    if (res.status !== 404) {
      throw new Error(
        `Gemini request failed (${res.status}): ${lastErrText.slice(0, 200)}`
      );
    }
  }

  if (!res || !res.ok) {
    throw new Error(
      `Gemini request failed (${res?.status ?? 500}): ${lastErrText.slice(0, 200)}`
    );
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
