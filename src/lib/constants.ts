/** Max image file size per file (bytes). */
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

/** Max number of reference images per request. */
export const MAX_IMAGES = 1;

/** Total multipart payload cap (bytes), loose upper bound. */
export const MAX_TOTAL_BYTES = 32 * 1024 * 1024;

export const MAX_NOTES_LENGTH = 4000;

export const MAX_URL_LENGTH = 2048;

/** Viewport for URL capture (plan default). */
export const CAPTURE_VIEWPORT = { width: 1440, height: 900 } as const;

export const NAV_TIMEOUT_MS = 25_000;

export const SCREENSHOT_TIMEOUT_MS = 30_000;

export const FETCH_HINTS_TIMEOUT_MS = 12_000;

export const MAX_HINTS_CHARS = 12_000;
