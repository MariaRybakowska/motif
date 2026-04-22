import { GoogleGenerativeAI } from "@google/generative-ai";
import {
  aestheticBriefSchema,
  type AestheticBrief,
} from "@/lib/brief-schema";

/** Default to a lighter multimodal model; override with GEMINI_MODEL in .env.local. */
const MODEL = process.env.GEMINI_MODEL ?? "gemini-2.5-flash-lite";

function stripJsonFence(text: string): string {
  const t = text.trim();
  const fence = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(t);
  if (fence) return fence[1].trim();
  return t;
}

function parseBriefJson(raw: string): { ok: true; data: unknown } | { ok: false } {
  const cleaned = stripJsonFence(raw);
  try {
    return { ok: true, data: JSON.parse(cleaned) };
  } catch {
    return { ok: false };
  }
}

const SYSTEM_PROMPT = `You are a senior creative director. Produce a decisive "Aesthetic Brief" as JSON only.
Infer confidently from visuals. Hex colors must be exactly #RRGGBB (six hex digits, uppercase allowed).
For each typography role, set "fontFamily" to a concrete, implementable CSS font stack (real font names + sensible fallbacks). These are directional suggestions, not legal claims.
Return JSON matching the user schema — no markdown outside JSON, no commentary.`;

function buildUserPrompt(parts: {
  notes?: string;
  url?: string;
  finalUrl?: string;
  cssHints?: string;
}): string {
  const chunks: string[] = [];
  chunks.push("Analyze the provided images and any page screenshot.");
  if (parts.url) chunks.push(`User URL (requested): ${parts.url}`);
  if (parts.finalUrl) chunks.push(`Page resolved to: ${parts.finalUrl}`);
  if (parts.notes?.trim()) {
    chunks.push("Additional direction from the user:\n" + parts.notes.trim());
  }
  if (parts.cssHints?.trim()) {
    chunks.push(
      "Optional CSS / HTML style hints (may be partial):\n" + parts.cssHints.trim(),
    );
  }
  chunks.push(
    `Respond with JSON only, shaped exactly as:
{
  "label": "AESTHETIC BRIEF" (optional string),
  "title": string (2-4 word mood name),
  "subtitle": string optional,
  "summary": string (one sharp positioning line + optional short clause),
  "palette": [ { "name": string, "hex": "#RRGGBB" }, ... exactly 6 entries ],
  "mood": string[] (5-16 short lowercase-ish tags),
  "typography": {
    "headline": { "fontFamily": string (CSS font stack), "exampleText": string, "guidance": string },
    "body": { "fontFamily": string, "exampleText": string, "guidance": string },
    "accent": { "fontFamily": string, "exampleText": string, "guidance": string }
  },
  "references": string[] (4-14 cultural / brand / era cues),
  "avoid": string[] (4-12 anti-patterns; each starts with a capital letter),
  "contrastWith": { "title": string, "paragraph": string } optional — include only if it adds clarity vs a plausible opposite aesthetic.
}`,
  );
  return chunks.join("\n\n");
}

export async function generateAestheticBrief(input: {
  notes?: string;
  url?: string;
  finalUrl?: string;
  cssHints?: string;
  userImages: { mimeType: string; base64: string }[];
  pageScreenshot?: { mimeType: string; base64: string };
}): Promise<{ brief: AestheticBrief; model: string }> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) {
    throw new Error("GEMINI_API_KEY is not configured");
  }

  const genAI = new GoogleGenerativeAI(key);
  const model = genAI.getGenerativeModel({
    model: MODEL,
    systemInstruction: SYSTEM_PROMPT,
  });

  const parts: (
    | { text: string }
    | { inlineData: { mimeType: string; data: string } }
  )[] = [{ text: buildUserPrompt(input) }];

  for (const img of input.userImages) {
    parts.push({
      inlineData: { mimeType: img.mimeType, data: img.base64 },
    });
  }
  if (input.pageScreenshot) {
    parts.push({
      inlineData: {
        mimeType: input.pageScreenshot.mimeType,
        data: input.pageScreenshot.base64,
      },
    });
    parts.push({
      text: "The previous image (if present after user references) is a full-viewport screenshot of the user-provided URL.",
    });
  }

  const run = async (repair?: string) => {
    const contentParts = repair
      ? [
          ...parts,
          {
            text: `${repair}\nReturn corrected JSON only.`,
          },
        ]
      : parts;
    try {
      const res = await model.generateContent({
        contents: [{ role: "user", parts: contentParts }],
        generationConfig: {
          temperature: 0.65,
          maxOutputTokens: 8192,
          responseMimeType: "application/json",
        },
      });
      const text = res.response.text();
      if (!text) throw new Error("Empty model response");
      return text;
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (/429|quota|Too Many Requests|RESOURCE_EXHAUSTED/i.test(msg)) {
        throw new Error(
          `Gemini quota or rate limit (model: ${MODEL}). Wait a minute and retry, ` +
            `or set GEMINI_MODEL in .env.local to another multimodal model (e.g. gemini-2.5-flash-lite, gemini-2.5-flash). ` +
            `If limits stay at zero, open Google AI Studio and enable billing or create a fresh API key. Details: https://ai.google.dev/gemini-api/docs/rate-limits`,
        );
      }
      throw e;
    }
  };

  let raw = await run();
  let parsed = parseBriefJson(raw);
  let checked = parsed.ok ? aestheticBriefSchema.safeParse(parsed.data) : null;

  if (!checked?.success) {
    const reason = checked?.error.message ?? "JSON parse failed";
    raw = await run(
      `Your previous output was invalid (${reason}).\nPrevious output (trimmed):\n${raw.slice(0, 6000)}\n\nEmit a single corrected JSON object only.`,
    );
    parsed = parseBriefJson(raw);
    checked = parsed.ok ? aestheticBriefSchema.safeParse(parsed.data) : null;
  }

  if (!checked?.success) {
    throw new Error(
      `Model JSON failed validation: ${checked?.error.message ?? "parse error"}`,
    );
  }

  return { brief: checked.data, model: MODEL };
}
