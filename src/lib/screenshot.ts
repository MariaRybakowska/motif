import { chromium, type Browser } from "playwright";
import {
  CAPTURE_VIEWPORT,
  NAV_TIMEOUT_MS,
  SCREENSHOT_TIMEOUT_MS,
} from "@/lib/constants";

export type ScreenshotOk = {
  ok: true;
  png: Buffer;
  width: number;
  height: number;
  finalUrl: string;
  warnings: string[];
};

export type ScreenshotErr = {
  ok: false;
  warnings: string[];
  message: string;
};

export type ScreenshotResult = ScreenshotOk | ScreenshotErr;

let browserPromise: Promise<Browser> | null = null;

function getSharedBrowser(): Promise<Browser> {
  if (!browserPromise) {
    browserPromise = chromium.launch({
      headless: true,
      args: ["--no-sandbox", "--disable-setuid-sandbox"],
    });
  }
  return browserPromise;
}

/**
 * Capture a PNG of the URL viewport. Reuses one Chromium instance per process.
 * Run `npx playwright install chromium` after install if browsers are missing.
 */
export async function captureUrlScreenshot(
  url: string,
  signal?: AbortSignal,
): Promise<ScreenshotResult> {
  const warnings: string[] = [];
  let browser: Browser | null = null;
  const onAbort = () => {
    /* caller handles cancellation via Promise.race if needed */
  };
  signal?.addEventListener("abort", onAbort, { once: true });

  try {
    browser = await getSharedBrowser();
    const context = await browser.newContext({
      viewport: { ...CAPTURE_VIEWPORT },
      deviceScaleFactor: 1,
      userAgent:
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Motif/0.1",
    });
    const page = await context.newPage();
    page.setDefaultNavigationTimeout(NAV_TIMEOUT_MS);
    page.setDefaultTimeout(SCREENSHOT_TIMEOUT_MS);

    const nav = await page.goto(url, {
      waitUntil: "domcontentloaded",
      timeout: NAV_TIMEOUT_MS,
    });
    if (!nav?.ok()) {
      warnings.push(`Navigation status: ${nav?.status() ?? "unknown"}`);
    }

    await new Promise((r) => setTimeout(r, 800));

    const png = await page.screenshot({ type: "png", fullPage: false });
    const finalUrl = page.url();
    await context.close();

    return {
      ok: true,
      png: Buffer.from(png),
      width: CAPTURE_VIEWPORT.width,
      height: CAPTURE_VIEWPORT.height,
      finalUrl,
      warnings,
    };
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    warnings.push(message);
    if (
      typeof message === "string" &&
      message.toLowerCase().includes("executable")
    ) {
      warnings.push(
        "Chromium for Playwright is missing — run `npm run setup-browser` once.",
      );
    }
    return { ok: false, warnings, message };
  } finally {
    signal?.removeEventListener("abort", onAbort);
  }
}
