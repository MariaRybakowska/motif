import { FETCH_HINTS_TIMEOUT_MS, MAX_HINTS_CHARS } from "@/lib/constants";

function truncate(s: string, max: number): string {
  if (s.length <= max) return s;
  return `${s.slice(0, max)}\n…[truncated]`;
}

function extractStyleBlocks(html: string): string[] {
  const out: string[] = [];
  const re = /<style[^>]*>([\s\S]*?)<\/style>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    out.push(m[1].trim());
    if (out.length >= 6) break;
  }
  return out;
}

function extractStylesheetHrefs(html: string, pageUrl: URL): string[] {
  const hrefs: string[] = [];
  const re = /<link[^>]+rel=["']stylesheet["'][^>]*>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    const tag = m[0];
    const hm = /href=["']([^"']+)["']/i.exec(tag);
    if (!hm) continue;
    try {
      const abs = new URL(hm[1], pageUrl).toString();
      hrefs.push(abs);
    } catch {
      /* skip */
    }
    if (hrefs.length >= 5) break;
  }
  return hrefs;
}

/**
 * Best-effort: pull inline `<style>` blocks and first few stylesheets (truncated).
 */
export async function fetchPageCssHints(
  pageUrl: string,
  signal?: AbortSignal,
): Promise<{ text: string; warnings: string[] }> {
  const warnings: string[] = [];
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), FETCH_HINTS_TIMEOUT_MS);
  const merged = new AbortController();
  const onAbort = () => merged.abort();
  signal?.addEventListener("abort", onAbort, { once: true });
  controller.signal.addEventListener("abort", onAbort, { once: true });

  try {
    const res = await fetch(pageUrl, {
      redirect: "follow",
      signal: merged.signal,
      headers: {
        "User-Agent":
          "MotifStyleBot/0.1 (+https://example.invalid; research prototype)",
        Accept: "text/html,application/xhtml+xml",
      },
    });
    if (!res.ok) {
      warnings.push(`HTML fetch returned ${res.status}`);
      return { text: "", warnings };
    }
    const ct = res.headers.get("content-type") ?? "";
    if (!ct.includes("text/html") && !ct.includes("application/xhtml")) {
      warnings.push(`Unexpected content-type for HTML: ${ct || "none"}`);
    }
    const html = await res.text();
    const base = new URL(pageUrl);
    const parts: string[] = [];

    const styles = extractStyleBlocks(html);
    if (styles.length) {
      parts.push("--- inline <style> blocks (truncated) ---\n");
      parts.push(truncate(styles.join("\n\n"), MAX_HINTS_CHARS / 2));
    }

    const hrefs = extractStylesheetHrefs(html, base);
    let budget = Math.floor(MAX_HINTS_CHARS / 2);
    for (const href of hrefs) {
      if (budget <= 200) break;
      try {
        const cssRes = await fetch(href, {
          redirect: "follow",
          signal: merged.signal,
          headers: {
            "User-Agent":
              "MotifStyleBot/0.1 (+https://example.invalid; research prototype)",
            Accept: "text/css,*/*;q=0.1",
          },
        });
        if (!cssRes.ok) {
          warnings.push(`Stylesheet ${href} → ${cssRes.status}`);
          continue;
        }
        const css = await cssRes.text();
        const chunk = truncate(css, Math.min(6000, budget));
        parts.push(`\n--- stylesheet: ${href} ---\n${chunk}`);
        budget -= chunk.length;
      } catch (e) {
        warnings.push(
          `Failed stylesheet ${href}: ${e instanceof Error ? e.message : String(e)}`,
        );
      }
    }

    return {
      text: truncate(parts.join("\n"), MAX_HINTS_CHARS),
      warnings,
    };
  } catch (e) {
    warnings.push(
      `HTML/CSS hints failed: ${e instanceof Error ? e.message : String(e)}`,
    );
    return { text: "", warnings };
  } finally {
    clearTimeout(t);
    signal?.removeEventListener("abort", onAbort);
  }
}
