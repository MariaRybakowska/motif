import { NextResponse } from "next/server";
import { aestheticBriefSchema, type AestheticBrief } from "@/lib/brief-schema";
import {
  MAX_IMAGES,
  MAX_IMAGE_BYTES,
  MAX_NOTES_LENGTH,
  MAX_TOTAL_BYTES,
  MAX_URL_LENGTH,
} from "@/lib/constants";
import { fetchPageCssHints } from "@/lib/fetch-page-hints";
import { generateAestheticBrief } from "@/lib/llm";
import { captureUrlScreenshot } from "@/lib/screenshot";
import { assertSafeHttpUrl } from "@/lib/url-guard";

export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

type AnalyzeBody = {
  brief: AestheticBrief;
  debug: {
    screenshotAvailable: boolean;
    /** Raw PNG bytes as base64 so the client can preview the capture. */
    screenshotPngBase64?: string;
    screenshotFinalUrl?: string;
    model?: string;
    warnings: string[];
  };
};

function extensionMime(name: string): string | null {
  const lower = name.toLowerCase();
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".gif")) return "image/gif";
  return null;
}

export async function POST(req: Request) {
  const warnings: string[] = [];

  try {
    const ct = req.headers.get("content-type") ?? "";
    if (!ct.includes("multipart/form-data")) {
      return NextResponse.json(
        { error: "Expected multipart/form-data" },
        { status: 415 },
      );
    }

    const form = await req.formData();
    const urlRaw = String(form.get("url") ?? "").trim();
    const notes = String(form.get("notes") ?? "").slice(0, MAX_NOTES_LENGTH);

    const files = form.getAll("images").filter((v): v is File => v instanceof File);

    if (files.length > MAX_IMAGES) {
      return NextResponse.json(
        { error: `Too many images (max ${MAX_IMAGES})` },
        { status: 400 },
      );
    }

    let total = 0;
    const userImages: { mimeType: string; base64: string }[] = [];

    for (const file of files) {
      if (!file.size) continue;
      if (file.size > MAX_IMAGE_BYTES) {
        return NextResponse.json(
          { error: `Image "${file.name}" exceeds ${MAX_IMAGE_BYTES} bytes` },
          { status: 400 },
        );
      }
      total += file.size;
      const ab = await file.arrayBuffer();
      let mime = file.type || extensionMime(file.name);
      if (!mime) {
        warnings.push(`Unknown MIME for ${file.name}; assuming image/jpeg`);
        mime = "image/jpeg";
      }
      if (!mime.startsWith("image/")) {
        return NextResponse.json(
          { error: `Not an image: ${file.name}` },
          { status: 400 },
        );
      }
      userImages.push({
        mimeType: mime,
        base64: Buffer.from(ab).toString("base64"),
      });
    }

    if (total > MAX_TOTAL_BYTES) {
      return NextResponse.json(
        { error: "Total upload size too large" },
        { status: 400 },
      );
    }

    if (!userImages.length && !urlRaw) {
      return NextResponse.json(
        { error: "Add at least one image or a URL to analyze" },
        { status: 400 },
      );
    }

    if (urlRaw.length > MAX_URL_LENGTH) {
      return NextResponse.json({ error: "URL too long" }, { status: 400 });
    }

    let pageScreenshot: { mimeType: string; base64: string } | undefined;
    let finalUrl: string | undefined;
    let cssHints = "";

    if (urlRaw) {
      const safe = assertSafeHttpUrl(urlRaw);
      if (!safe.ok) {
        return NextResponse.json({ error: safe.reason }, { status: 400 });
      }

      const hintsTask = fetchPageCssHints(safe.url).then((r) => {
        warnings.push(...r.warnings);
        return r.text;
      });

      const shot = await captureUrlScreenshot(safe.url);
      if (shot.ok) {
        warnings.push(...shot.warnings);
        pageScreenshot = { mimeType: "image/png", base64: shot.png.toString("base64") };
        finalUrl = shot.finalUrl;
      } else {
        warnings.push(...shot.warnings);
        warnings.push("Screenshot capture failed — continuing with URL text + CSS hints only.");
      }

      try {
        cssHints = await hintsTask;
      } catch (e) {
        warnings.push(
          `CSS hint task error: ${e instanceof Error ? e.message : String(e)}`,
        );
      }
    }

    const { brief, model } = await generateAestheticBrief({
      notes: notes || undefined,
      url: urlRaw || undefined,
      finalUrl,
      cssHints: cssHints || undefined,
      userImages,
      pageScreenshot,
    });

    const parsed = aestheticBriefSchema.safeParse(brief);
    if (!parsed.success) {
      warnings.push(`Brief schema re-check failed: ${parsed.error.message}`);
    }

    const body: AnalyzeBody = {
      brief,
      debug: {
        screenshotAvailable: Boolean(pageScreenshot),
        screenshotPngBase64: pageScreenshot?.base64,
        screenshotFinalUrl: finalUrl,
        model,
        warnings,
      },
    };

    return NextResponse.json(body);
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    if (message.includes("GEMINI_API_KEY")) {
      return NextResponse.json(
        { error: "Server missing GEMINI_API_KEY", warnings },
        { status: 503 },
      );
    }
    console.error(e);
    return NextResponse.json(
      { error: message || "Analyze failed", warnings },
      { status: 500 },
    );
  }
}
