"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AestheticBriefView } from "@/components/AestheticBriefView";
import type { AnalyzeResponse } from "@/lib/api-types";
import { aestheticBriefToMarkdown } from "@/lib/brief-to-markdown";
import { MAX_IMAGE_BYTES } from "@/lib/constants";

type ResultViewTab = "brief" | "markdown";

const labelClass =
  "text-[11px] font-medium uppercase tracking-[0.06em] text-motif-muted";

const uiBtnSecondary =
  "rounded-[3px] border-[0.5px] border-motif-line bg-transparent px-[22px] py-[9px] text-[13px] font-normal tracking-[0.04em] text-motif-ink transition-colors duration-150 hover:bg-motif-surface-2 disabled:opacity-50";

function formatBytes(n: number) {
  if (n >= 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  if (n >= 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${n} B`;
}

export function MotifApp() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [url, setUrl] = useState("");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AnalyzeResponse | null>(null);
  const [mdCopied, setMdCopied] = useState(false);
  const [resultTab, setResultTab] = useState<ResultViewTab>("brief");
  const [markdownDraft, setMarkdownDraft] = useState("");

  const previews = useMemo(() => {
    return files.map((f) => ({ file: f, url: URL.createObjectURL(f) }));
  }, [files]);

  useEffect(() => {
    return () => {
      previews.forEach((p) => URL.revokeObjectURL(p.url));
    };
  }, [previews]);

  const onFiles = useCallback((list: FileList | null) => {
    if (!list?.length) return;
    setError(null);
    const f = list[0];
    if (!f.type.startsWith("image/")) {
      setError("Please choose an image file.");
      return;
    }
    if (f.size > MAX_IMAGE_BYTES) {
      setError(
        `"${f.name}" is too large (max ${formatBytes(MAX_IMAGE_BYTES)}).`,
      );
      return;
    }
    setFiles([f]);
  }, []);

  const clearFile = () => {
    setFiles([]);
    setError(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const analyze = async () => {
    setError(null);
    if (!files.length && !url.trim()) {
      setError("Add at least one image or a URL.");
      return;
    }
    setLoading(true);
    setResult(null);
    setMarkdownDraft("");
    setMdCopied(false);
    try {
      const fd = new FormData();
      for (const f of files) fd.append("images", f);
      fd.set("url", url.trim());
      fd.set("notes", notes);
      const controller = new AbortController();
      const t = window.setTimeout(() => controller.abort(), 55_000);
      try {
        const res = await fetch("/api/analyze", {
          method: "POST",
          body: fd,
          signal: controller.signal,
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || `Request failed (${res.status})`);
        }
        const payload = data as AnalyzeResponse;
        setResult(payload);
        setMarkdownDraft(aestheticBriefToMarkdown(payload.brief));
        setResultTab("brief");
      } finally {
        window.clearTimeout(t);
      }
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") {
        setError("Request timed out — try fewer images or a simpler URL.");
      } else {
        setError(e instanceof Error ? e.message : "Something went wrong");
      }
    } finally {
      setLoading(false);
    }
  };

  const printBrief = () => window.print();

  const copyAgentMarkdown = useCallback(async () => {
    if (!markdownDraft.trim()) return;
    try {
      await navigator.clipboard.writeText(markdownDraft);
      setMdCopied(true);
      window.setTimeout(() => setMdCopied(false), 2000);
    } catch {
      /* clipboard blocked or unavailable */
    }
  }, [markdownDraft]);

  const resetMarkdownFromBrief = useCallback(() => {
    if (!result) return;
    setMarkdownDraft(aestheticBriefToMarkdown(result.brief));
  }, [result]);

  return (
    <div className="min-h-screen bg-motif-bg px-4 pb-16 pt-10 md:px-10 lg:flex lg:h-dvh lg:max-h-dvh lg:min-h-0 lg:flex-col lg:overflow-hidden lg:overscroll-y-none lg:pb-6 lg:pt-6 print:h-auto print:max-h-none print:overflow-visible">
      <div className="mx-auto grid w-full max-w-[min(90rem,calc(100vw-2rem))] gap-10 lg:flex-1 lg:min-h-0 lg:grid-cols-[minmax(17.5rem,24%)_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)] lg:items-stretch lg:gap-8">
        <div className="no-print flex min-h-0 flex-col gap-6 lg:overflow-y-auto lg:overflow-x-hidden lg:pr-1">
          <header className="shrink-0">
            <p className={`${labelClass} flex items-baseline gap-2`}>
              <span>Motif</span>
              <span
                className="inline-block size-1.5 shrink-0 translate-y-px rounded-full bg-motif-accent"
                aria-hidden
              />
            </p>
            <h1 className="mt-2 font-serif text-2xl font-light leading-[1.1] tracking-[-0.03em] text-motif-ink md:text-3xl lg:text-[1.65rem]">
              Style extraction
            </h1>
            <p className="mt-2 text-[15px] font-normal leading-[1.7] text-motif-muted lg:text-[15px]">
              Drop references, paste a link, add optional direction — get a
              single-sheet aesthetic brief you can print to PDF.
            </p>
          </header>

          <div className="shrink-0 rounded-[6px] border-[0.5px] border-motif-line bg-motif-surface p-6 lg:p-5">
            <span className="inline-flex rounded-[3px] border-[0.5px] border-motif-line bg-motif-surface-2 px-2 py-0.5 text-[11px] font-medium uppercase tracking-[0.06em] text-motif-ink">
              Image
            </span>
            <input
              ref={fileInputRef}
              id="motif-ref-image"
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(e) => {
                onFiles(e.target.files);
                e.target.value = "";
              }}
            />
            {previews.length === 0 ? (
              <label
                htmlFor="motif-ref-image"
                className="mt-4 flex min-h-[10.5rem] cursor-pointer flex-col items-center justify-center rounded-[6px] border-[0.5px] border-dashed border-motif-line bg-motif-surface-2 px-4 py-8 text-center transition-colors duration-150 hover:border-motif-muted lg:mt-3 lg:min-h-[9rem] lg:px-4 lg:py-6"
                onDragOver={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onFiles(e.dataTransfer.files);
                }}
              >
                <svg
                  className="mb-3 h-10 w-10 text-motif-muted lg:mb-2 lg:h-8 lg:w-8"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.2"
                  aria-hidden
                >
                  <path d="M12 16V7M12 7l3.5 3.5M12 7L8.5 10.5" />
                  <rect x="4" y="4" width="16" height="16" rx="1" />
                </svg>
                <p className="text-[15px] font-normal text-motif-ink">
                  Drop one image or click to choose
                </p>
                <p className="mt-1 max-w-xs text-[13px] leading-[1.4] text-motif-muted">
                  One reference · max {formatBytes(MAX_IMAGE_BYTES)}
                </p>
              </label>
            ) : (
              <div className="relative mt-4 flex min-h-[10.5rem] flex-col rounded-[6px] border-[0.5px] border-dashed border-motif-line bg-motif-surface-2 lg:min-h-[9rem]">
                <div className="flex min-h-0 flex-1 items-center justify-center p-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={previews[0].url}
                    alt={previews[0].file.name}
                    className="max-h-44 max-w-full object-contain"
                  />
                </div>
                <div className="flex shrink-0 items-center justify-center gap-2 border-t-[0.5px] border-motif-line bg-motif-surface px-2 py-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="text-[13px] font-normal text-motif-ink underline-offset-2 transition-colors duration-150 hover:text-motif-muted hover:underline"
                  >
                    Replace
                  </button>
                  <span className="text-motif-line" aria-hidden>
                    |
                  </span>
                  <button
                    type="button"
                    onClick={clearFile}
                    className="text-[13px] font-normal text-motif-muted underline-offset-2 transition-colors duration-150 hover:text-motif-ink hover:underline"
                  >
                    Remove
                  </button>
                </div>
              </div>
            )}

            <div className="relative my-8 lg:my-6">
              <div className="absolute inset-0 flex items-center" aria-hidden>
                <div className="w-full border-t-[0.5px] border-motif-line" />
              </div>
              <div className="relative flex justify-center">
                <span className="bg-motif-surface px-2 text-[13px] font-normal text-motif-muted">
                  and / or
                </span>
              </div>
            </div>

            <label className={`${labelClass} block`}>Website URL</label>
            <input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="Paste a website URL to capture layout + stack hints."
              className="mt-2 h-9 w-full rounded-[3px] border-[0.5px] border-motif-line bg-motif-surface-2 px-3 text-[13px] font-normal leading-[1.4] text-motif-muted outline-none transition-colors duration-150 placeholder:text-motif-muted focus:border-motif-ink focus:text-motif-ink"
            />

            <label className={`${labelClass} mt-6 block lg:mt-5`}>
              Extra direction (optional)
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
              placeholder="e.g. SS25 womenswear, quiet luxury, no neon, editorial not e‑commerce…"
              className="mt-2 max-h-40 w-full resize-none rounded-[3px] border-[0.5px] border-motif-line bg-motif-surface-2 px-3 py-2 text-[13px] font-normal leading-[1.7] text-motif-muted outline-none transition-colors duration-150 placeholder:text-motif-muted focus:border-motif-ink focus:text-motif-ink lg:max-h-28"
            />

            <div className="mt-8 flex flex-wrap items-center gap-4 lg:mt-6">
              <button
                type="button"
                onClick={analyze}
                disabled={loading}
                className="inline-flex items-center gap-2 rounded-[3px] bg-motif-ink px-[22px] py-[9px] text-[13px] font-normal tracking-[0.04em] text-white transition-opacity duration-150 hover:opacity-90 disabled:opacity-50"
              >
                {loading ? "Analysing…" : "Analyse"}
                <span aria-hidden>→</span>
              </button>
              <p className="text-[13px] leading-[1.4] text-motif-muted">
                Optional: one image · {formatBytes(MAX_IMAGE_BYTES)} max
              </p>
            </div>

            {error ? (
              <p className="mt-4 rounded-[3px] border-[0.5px] border-motif-line bg-motif-surface-2 px-3 py-2 text-[13px] font-normal text-motif-ink">
                {error}
              </p>
            ) : null}
          </div>

          {result ? (
            <div className="shrink-0 rounded-[6px] border-[0.5px] border-motif-line bg-motif-surface p-5 lg:p-4">
              <h2 className={labelClass}>Capture preview</h2>
              {result.debug.screenshotPngBase64 ? (
                <div className="mt-3 overflow-hidden rounded-[6px] border-[0.5px] border-motif-line">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`data:image/png;base64,${result.debug.screenshotPngBase64}`}
                    alt="Captured page viewport"
                    className="max-h-64 w-full object-cover object-top lg:max-h-36"
                  />
                </div>
              ) : (
                <p className="mt-2 text-[15px] leading-[1.7] text-motif-muted">
                  No screenshot available (link empty or capture failed). Analysis
                  used your images, notes, and any fetched CSS hints only.
                </p>
              )}
              {result.debug.screenshotFinalUrl ? (
                <p className="mt-2 break-all text-[13px] text-motif-muted">
                  Final URL: {result.debug.screenshotFinalUrl}
                </p>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="flex min-h-[320px] min-w-0 flex-col lg:min-h-0 lg:overflow-hidden">
          {loading ? (
            <div className="flex h-full min-h-0 flex-1 flex-col lg:overflow-hidden">
              <div className="animate-pulse space-y-4 rounded-[6px] border-[0.5px] border-motif-line bg-motif-surface p-8 lg:flex-1 lg:overflow-y-auto lg:p-6">
                <div className="h-4 w-24 rounded-[3px] bg-motif-surface-2" />
                <div className="h-10 w-2/3 rounded-[3px] bg-motif-surface-2" />
                <div className="h-16 w-full rounded-[3px] bg-motif-surface-2" />
                <div className="h-28 w-full rounded-[3px] bg-motif-surface-2" />
              </div>
            </div>
          ) : result ? (
            <div className="flex min-h-0 flex-1 flex-col gap-4 lg:gap-3">
              <div className="result-view-tablist no-print flex shrink-0 flex-wrap items-stretch justify-between gap-4 border-b-[0.5px] border-motif-line pb-4">
                <div
                  className="flex overflow-hidden rounded-[3px] border-[0.5px] border-motif-line bg-motif-surface"
                  role="tablist"
                  aria-label="Result view"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={resultTab === "brief"}
                    id="tab-brief"
                    aria-controls="panel-brief"
                    onClick={() => setResultTab("brief")}
                    className={`px-4 py-2 text-[13px] font-normal tracking-[0.04em] transition-colors duration-150 ${
                      resultTab === "brief"
                        ? "bg-motif-ink text-motif-paper"
                        : "text-motif-ink hover:bg-motif-surface-2"
                    }`}
                  >
                    Brief
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={resultTab === "markdown"}
                    id="tab-markdown"
                    aria-controls="panel-markdown"
                    onClick={() => setResultTab("markdown")}
                    className={`border-l-[0.5px] border-motif-line px-4 py-2 text-[13px] font-normal tracking-[0.04em] transition-colors duration-150 ${
                      resultTab === "markdown"
                        ? "bg-motif-ink text-motif-paper"
                        : "text-motif-ink hover:bg-motif-surface-2"
                    }`}
                  >
                    Agent markdown
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={copyAgentMarkdown}
                    className={uiBtnSecondary}
                  >
                    {mdCopied ? "Copied" : "Copy"}
                  </button>
                  <button
                    type="button"
                    onClick={printBrief}
                    className={uiBtnSecondary}
                  >
                    Print / PDF
                  </button>
                </div>
              </div>

              <div className="relative min-h-0 min-w-0 flex-1">
                <div
                  id="panel-brief"
                  role="tabpanel"
                  aria-hidden={resultTab !== "brief"}
                  className={`brief-print-root absolute inset-0 z-10 flex min-h-0 flex-col overflow-hidden print:relative print:inset-auto print:z-auto print:h-auto print:overflow-visible ${
                    resultTab !== "brief"
                      ? "invisible pointer-events-none z-0 print:visible print:pointer-events-auto print:z-[5]"
                      : ""
                  }`}
                >
                  <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-y-contain print:max-h-none print:overflow-visible lg:pb-1">
                    <AestheticBriefView brief={result.brief} />
                  </div>
                </div>

                <div
                  id="panel-markdown"
                  role="tabpanel"
                  aria-hidden={resultTab !== "markdown"}
                  className={`markdown-editor-panel absolute inset-0 z-10 flex min-h-0 flex-col gap-3 overflow-hidden print:hidden ${
                    resultTab !== "markdown"
                      ? "invisible pointer-events-none z-0"
                      : ""
                  }`}
                >
                  <div className="flex shrink-0 flex-wrap items-start justify-between gap-3">
                    <p className="max-w-xl text-[13px] leading-[1.4] text-motif-muted">
                      Edit the markdown for agents, then use{" "}
                      <span className="font-medium text-motif-ink">Copy</span>. Resets
                      when you run Analyse again, or use Reset to restore from the
                      brief.
                    </p>
                    <button
                      type="button"
                      onClick={resetMarkdownFromBrief}
                      className={`${uiBtnSecondary} shrink-0`}
                    >
                      Reset
                    </button>
                  </div>
                  <textarea
                    value={markdownDraft}
                    onChange={(e) => setMarkdownDraft(e.target.value)}
                    spellCheck={false}
                    className="min-h-0 w-full flex-1 resize-none rounded-[3px] border-[0.5px] border-motif-line bg-motif-surface-2 p-3 font-mono text-[13px] font-normal leading-relaxed text-motif-ink outline-none transition-colors duration-150 focus:border-motif-ink"
                    aria-label="Agent markdown (editable)"
                  />
                </div>
              </div>
              {result.debug.warnings.length ? (
                <div className="no-print mt-0 shrink-0 rounded-[6px] border-[0.5px] border-motif-line bg-motif-surface-2 p-4 text-[13px] text-motif-ink lg:max-h-32 lg:overflow-y-auto">
                  <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-motif-muted">
                    Warnings
                  </p>
                  <ul className="mt-2 list-disc space-y-1 pl-4 text-[13px] font-normal leading-[1.4] text-motif-ink">
                    {result.debug.warnings.map((w) => (
                      <li key={w}>{w}</li>
                    ))}
                  </ul>
                  {result.debug.model ? (
                    <p className="mt-2 text-[11px] text-motif-muted">
                      Model: {result.debug.model}
                    </p>
                  ) : null}
                </div>
              ) : result.debug.model ? (
                <p className="no-print mt-0 shrink-0 text-[11px] text-motif-muted">
                  Model: {result.debug.model}
                </p>
              ) : null}
            </div>
          ) : (
            <div className="flex min-h-[360px] flex-1 flex-col items-center justify-center rounded-[6px] border-[0.5px] border-dashed border-motif-line bg-motif-surface p-8 text-center lg:min-h-0">
              <p className="font-serif text-xl font-light leading-[1.1] tracking-[-0.03em] text-motif-ink md:text-2xl">
                Your aesthetic brief will appear here.
              </p>
              <p className="mt-2 max-w-sm text-[15px] leading-[1.7] text-motif-muted">
                Add visual references or a URL, then run Analyse. Use print to
                export a single-sheet PDF.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
