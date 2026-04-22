"use client";

import { useCallback, useState } from "react";
import type { AestheticBrief } from "@/lib/brief-schema";
import { safeFontFamilyCss } from "@/lib/safe-font-family-css";

const labelClass =
  "text-[11px] font-medium uppercase tracking-[0.06em] text-motif-muted";

function PaletteSwatch({ name, hex }: { name: string; hex: string }) {
  const [copied, setCopied] = useState(false);

  const copy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(hex);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard unavailable */
    }
  }, [hex]);

  return (
    <div className="group flex flex-col items-center gap-1">
      <button
        type="button"
        onClick={copy}
        title="Click to copy hex"
        aria-label={`Copy colour ${hex}`}
        className="relative flex flex-col items-center rounded-[3px] outline-none focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-motif-ink"
      >
        <div
          className="h-12 w-12 rounded-[3px] border-[0.5px] border-motif-line transition-colors group-hover:border-motif-muted"
          style={{ backgroundColor: hex }}
        />
      </button>
      <div className="flex h-4 w-full items-center justify-center text-[11px] text-motif-muted">
        <span
          className={
            copied
              ? "font-medium text-motif-ink"
              : "opacity-0 transition-opacity duration-150 group-hover:opacity-100"
          }
        >
          {copied ? "Copied" : "Click to copy"}
        </span>
      </div>
      <p className="text-center text-[13px] font-normal text-motif-ink">{name}</p>
      <button
        type="button"
        onClick={copy}
        title="Click to copy hex"
        className="font-mono text-[11px] text-motif-muted underline-offset-2 transition-colors duration-150 hover:text-motif-ink hover:underline"
      >
        {hex}
      </button>
    </div>
  );
}

const TYPO_KEYS = [
  ["Headline", "headline"],
  ["Body / supporting", "body"],
  ["Accent / labels", "accent"],
] as const;

export function AestheticBriefView({ brief }: { brief: AestheticBrief }) {
  return (
    <article className="print-paper rounded-[6px] border-[0.5px] border-motif-line bg-motif-paper p-6 md:px-6 md:py-8">
      <header className="border-b-[0.5px] border-motif-line pb-6">
        <p className={labelClass}>{brief.label ?? "Aesthetic brief"}</p>
        <h1 className="mt-2 font-serif text-3xl font-light leading-[1.1] tracking-[-0.03em] text-motif-ink md:text-[2.25rem]">
          {brief.title}
        </h1>
        {brief.subtitle ? (
          <p className="mt-3 text-[13px] font-normal leading-[1.4] text-motif-muted">
            {brief.subtitle}
          </p>
        ) : null}
        <p className="mt-4 max-w-prose text-[15px] font-normal leading-[1.7] text-motif-ink">
          {brief.summary}
        </p>
      </header>

      <section className="mt-8">
        <h2 className={labelClass}>Color palette</h2>
        <p className="mt-1 text-[13px] leading-relaxed text-motif-muted">
          Hover a swatch for “Click to copy”, or click the swatch / hex.
        </p>
        <div className="mt-6 flex flex-wrap gap-8">
          {brief.palette.map((c, i) => (
            <PaletteSwatch key={`${c.hex}-${i}`} name={c.name} hex={c.hex} />
          ))}
        </div>
      </section>

      <section className="mt-8">
        <h2 className={labelClass}>Mood</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {brief.mood.map((m) => (
            <span
              key={m}
              className="rounded-[3px] border-[0.5px] border-motif-line bg-motif-surface-2 px-2 py-0.5 text-[11px] font-medium uppercase tracking-[0.06em] text-motif-ink"
            >
              {m}
            </span>
          ))}
        </div>
      </section>

      <section className="mt-8">
        <h2 className={labelClass}>Typography</h2>
        <p className="mt-1 text-[13px] leading-relaxed text-motif-muted">
          Suggested stacks — samples preview each role. Generated content may use
          different faces; Motif chrome stays Inter + DM Sans only.
        </p>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {TYPO_KEYS.map(([label, key]) => {
            const block = brief.typography[key];
            const fontCss = safeFontFamilyCss(block.fontFamily);
            const previewClass =
              key === "headline"
                ? "font-serif text-2xl font-light leading-[1.1] tracking-[-0.03em] text-motif-ink md:text-3xl"
                : key === "body"
                  ? "text-[15px] font-normal leading-[1.7] text-motif-ink md:text-base"
                  : `${labelClass} text-[11px] text-motif-ink`;

            return (
              <div
                key={key}
                className="flex flex-col rounded-[6px] border-[0.5px] border-motif-line bg-motif-bg p-5"
              >
                <p className={labelClass}>{label}</p>
                <p className="mt-2 break-words font-mono text-[12px] font-normal leading-snug text-motif-ink">
                  {block.fontFamily}
                </p>
                <div className="mt-4 border-t-[0.5px] border-motif-line pt-4">
                  <p
                    className={previewClass}
                    style={fontCss ? { fontFamily: fontCss } : undefined}
                  >
                    {block.exampleText}
                  </p>
                </div>
                <p className="mt-3 text-[13px] font-normal leading-relaxed text-motif-muted">
                  {block.guidance}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {brief.contrastWith ? (
        <section className="mt-8 rounded-[6px] border-[0.5px] border-motif-line bg-motif-surface-2 px-4 py-6 md:px-5">
          <h2 className="font-serif text-xl font-light tracking-[-0.03em] text-motif-ink">
            {brief.contrastWith.title}
          </h2>
          <p className="mt-3 text-[13px] font-normal leading-relaxed text-motif-ink">
            {brief.contrastWith.paragraph}
          </p>
        </section>
      ) : null}

      <section className="mt-8">
        <h2 className={labelClass}>Visual references</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {brief.references.map((r) => (
            <span
              key={r}
              className="rounded-[3px] border-[0.5px] border-motif-line bg-motif-surface-2 px-2 py-0.5 text-[13px] text-motif-muted"
            >
              {r}
            </span>
          ))}
        </div>
      </section>

      <section className="mt-8">
        <h2 className={labelClass}>What to avoid</h2>
        <ul className="mt-3 space-y-2">
          {brief.avoid.map((line) => (
            <li key={line} className="flex gap-2 text-[15px] font-normal text-motif-ink">
              <span className="mt-0.5 text-motif-muted" aria-hidden>
                −
              </span>
              <span>{line}</span>
            </li>
          ))}
        </ul>
      </section>
    </article>
  );
}
