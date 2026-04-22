const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "0.0.0.0",
  "::1",
  "metadata.google.internal",
  "metadata.goog",
]);

function isPrivateIpv4(host: string): boolean {
  if (host === "127.0.0.1") return true;
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (!m) return false;
  const o = m.slice(1, 5).map((x) => Number(x));
  if (o.some((n) => Number.isNaN(n) || n > 255)) return false;
  const [a, b] = o;
  if (a === 10) return true;
  if (a === 127) return true;
  if (a === 0) return true;
  if (a === 192 && b === 168) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  return false;
}

export type UrlGuardResult =
  | { ok: true; url: string; origin: string }
  | { ok: false; reason: string };

/**
 * Basic SSRF guard: only http(s), block obvious local/private targets.
 */
export function assertSafeHttpUrl(raw: string): UrlGuardResult {
  let parsed: URL;
  try {
    parsed = new URL(raw.trim());
  } catch {
    return { ok: false, reason: "Invalid URL" };
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return { ok: false, reason: "Only http and https URLs are allowed" };
  }
  const host = parsed.hostname.toLowerCase();
  if (!host) return { ok: false, reason: "Missing host" };
  if (BLOCKED_HOSTNAMES.has(host)) {
    return { ok: false, reason: "This host is not allowed" };
  }
  if (isPrivateIpv4(host)) {
    return { ok: false, reason: "Private/local addresses are not allowed" };
  }
  if (host.endsWith(".local")) {
    return { ok: false, reason: "This host is not allowed" };
  }
  return { ok: true, url: parsed.toString(), origin: parsed.origin };
}
