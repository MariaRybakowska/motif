# Motif platform UI — agent reference

Use this together with each run’s aesthetic brief. These rules describe **Motif product chrome** (the app frame), not the analysed brand’s palette.

## Colours (CSS variables)

Define tokens only in `:root` / `@theme` in `src/app/globals.css` — never scatter hex values in components.

| Token | Hex (default) | Role |
|-------|---------------|------|
| `--motif-bg` | `#ffffff` | **Page canvas** — white. |
| `--motif-surface` | `#faf8f4` | **Warm elevated panels** — form shell, empty state, capture preview. |
| `--motif-surface-2` | `#f0ebe3` | **Inset blocks** — drop zone, inputs, mood chips, markdown editor. |
| `--motif-paper` | `#faf8f4` | **Brief / print sheet** — warm, slightly off white. |
| `--motif-ink` | `#0f0f0e` | Primary text and **neutral primary buttons** (fill + white label). |
| `--motif-muted` | `#5a6470` | Secondary copy, placeholders. |
| `--motif-line` | `#e4dfd6` | Hairline borders — warm grey. |
| `--motif-accent` | `#c1440e` | **Brand punctuation only** — e.g. dot after “Motif”. **Not** main CTA fill. |
| `--motif-accent-tint` | `#f9ede7` | Optional subtle tint; use sparingly. |

## Accent usage

- **One small accent moment** on chrome: the wordmark `Motif` plus a **red dot** (accent) after the name.
- **Primary actions** (e.g. Analyse): **neutral** — `background: var(--motif-ink)`, **white** text, no red fill.

## Typography & layout

Unchanged from the global Motif spec: DM Sans 300 for display headings, Inter 400/500 for UI and body, 8px spacing grid, 3px / 6px radii max, no shadows, hairline borders only.

## Generated markdown export

Each analysis appends **Motif platform** instructions to the agent markdown so tools know how Motif chrome behaves vs the extracted brand.

---

*Keep this file aligned with `src/app/globals.css` and `briefToAgentGuideData` in `src/lib/generateMarkdown.ts`.*
