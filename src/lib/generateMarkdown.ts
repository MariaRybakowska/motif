/**
 * Agent-ready brand guide as Markdown.
 * Spec: structured sections (For agents, Colors + :root, Typography, Layout, Components, Avoid, Agent instructions).
 * Entry: `generateMarkdown(data)` — `data` is unknown JSON; use `briefToAgentGuideData` for Motif briefs.
 * `briefToAgentGuideData` prepends Motif platform UI rules (see `docs/MOTIF_PLATFORM_FOR_AGENTS.md`).
 */
import type { AestheticBrief } from "@/lib/brief-schema";

/** Parsed analysis JSON → agent-ready brand guide (all fields optional except where noted). */
export type MotifAgentGuideColor = {
  role?: string;
  hex?: string;
  name?: string;
  whenToUse?: string;
};

export type MotifAgentGuideTypography = {
  role?: string;
  fontName?: string;
  googleFontsUrl?: string;
  cssStack?: string;
  usage?: string;
  sizes?: string;
  weight?: string;
};

export type MotifAgentGuideData = {
  aestheticName?: string;
  description?: string;
  moodKeywords?: string[];
  colors?: MotifAgentGuideColor[];
  typography?: MotifAgentGuideTypography[];
  layout?: {
    maxWidth?: string;
    baseUnit?: string;
    pattern?: string;
    borderRadius?: string;
    sectionPadding?: string;
  };
  components?: {
    primaryButton?: string;
    card?: string;
    input?: string;
  };
  avoid?: string[];
  agentInstructions?: string[];
};

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function pickString(v: unknown): string | undefined {
  return typeof v === "string" && v.trim() ? v.trim() : undefined;
}

function pickStringArray(v: unknown): string[] | undefined {
  if (!Array.isArray(v)) return undefined;
  const out = v.filter((x): x is string => typeof x === "string" && Boolean(x.trim()));
  return out.length ? out : undefined;
}

/** Coerce unknown JSON into MotifAgentGuideData (shallow). */
export function normalizeAgentGuideData(data: unknown): MotifAgentGuideData {
  if (!isRecord(data)) return {};
  const colorsRaw = data.colors;
  const colors: MotifAgentGuideColor[] | undefined = Array.isArray(colorsRaw)
    ? colorsRaw
        .map((c) =>
          isRecord(c)
            ? {
                role: pickString(c.role),
                hex: pickString(c.hex),
                name: pickString(c.name),
                whenToUse: pickString(c.whenToUse),
              }
            : {},
        )
        .filter((c) => c.hex)
    : undefined;

  const typoRaw = data.typography;
  let typography: MotifAgentGuideTypography[] | undefined;
  if (Array.isArray(typoRaw)) {
    typography = typoRaw
      .map((t) =>
        isRecord(t)
          ? {
              role: pickString(t.role),
              fontName: pickString(t.fontName),
              googleFontsUrl: pickString(t.googleFontsUrl),
              cssStack: pickString(t.cssStack),
              usage: pickString(t.usage),
              sizes: pickString(t.sizes),
              weight: pickString(t.weight),
            }
          : {},
      )
      .filter((t) => t.role || t.cssStack || t.fontName);
  } else if (isRecord(typoRaw)) {
    typography = Object.entries(typoRaw)
      .map(([key, val]) => {
        if (!isRecord(val)) {
          return {
            role: key,
          };
        }
        return {
          role: pickString(val.role) ?? key,
          fontName: pickString(val.fontName),
          googleFontsUrl: pickString(val.googleFontsUrl),
          cssStack: pickString(val.cssStack),
          usage: pickString(val.usage),
          sizes: pickString(val.sizes),
          weight: pickString(val.weight),
        };
      })
      .filter((t) => t.role || t.cssStack || t.fontName);
  }

  const layout = isRecord(data.layout)
    ? {
        maxWidth: pickString(data.layout.maxWidth),
        baseUnit: pickString(data.layout.baseUnit),
        pattern: pickString(data.layout.pattern),
        borderRadius: pickString(data.layout.borderRadius),
        sectionPadding: pickString(data.layout.sectionPadding),
      }
    : undefined;

  const components = isRecord(data.components)
    ? {
        primaryButton: pickString(data.components.primaryButton),
        card: pickString(data.components.card),
        input: pickString(data.components.input),
      }
    : undefined;

  const hasLayout = layout && Object.values(layout).some(Boolean);
  const hasComponents = components && Object.values(components).some(Boolean);

  return {
    aestheticName: pickString(data.aestheticName),
    description: pickString(data.description),
    moodKeywords: pickStringArray(data.moodKeywords),
    colors: colors?.length ? colors : undefined,
    typography: typography?.length ? typography : undefined,
    layout: hasLayout ? layout : undefined,
    components: hasComponents ? components : undefined,
    avoid: pickStringArray(data.avoid),
    agentInstructions: pickStringArray(data.agentInstructions),
  };
}

function mdCell(s: string): string {
  return s.replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
}

function slugRole(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "color";
}

function firstFamilyFromStack(stack: string): string | null {
  const t = stack.trim();
  const m = t.match(/^['"]?([^,'"]+)/);
  return m ? m[1].trim() : null;
}

function googleFontsCss2Import(family: string): string {
  const q = family.replace(/ /g, "+");
  return `@import url('https://fonts.googleapis.com/css2?family=${q}:wght@400;500;600;700&display=swap');`;
}

/**
 * Prepended to every exported agent markdown so tools distinguish Motif chrome from the extracted brand.
 * Keep in sync with `docs/MOTIF_PLATFORM_FOR_AGENTS.md` and `src/app/globals.css`.
 */
const MOTIF_PLATFORM_AGENT_INSTRUCTIONS: string[] = [
  "Motif product chrome: the page canvas is white (`--motif-bg`). Cards, forms, and the brief use warm neutral surfaces (`--motif-surface`, `--motif-surface-2`, `--motif-paper`) so panels read slightly warmer than the background.",
  "Primary actions in Motif use neutral ink (`--motif-ink`) with white text — do not use the accent colour as the main CTA fill (it reads like an error state).",
  "Reserve `--motif-accent` for small brand punctuation only (e.g. a dot after the Motif wordmark), not for large filled controls.",
];

/** Map Motif aesthetic brief → agent guide payload (palette/typography from the brief; Motif platform lines are fixed). */
export function briefToAgentGuideData(brief: AestheticBrief): MotifAgentGuideData {
  const colors: MotifAgentGuideColor[] = brief.palette.map((c) => {
    const role = slugRole(c.name);
    return {
      role,
      hex: c.hex,
      name: c.name,
      whenToUse:
        "Apply where this swatch supports hierarchy, surfaces, or accents described in the brief.",
    };
  });

  const typoRoles: { key: keyof AestheticBrief["typography"]; label: string }[] = [
    { key: "headline", label: "Headline" },
    { key: "body", label: "Body / supporting" },
    { key: "accent", label: "Accent / labels" },
  ];

  const typography: MotifAgentGuideTypography[] = typoRoles.map(({ key, label }) => {
    const block = brief.typography[key];
    const first = firstFamilyFromStack(block.fontFamily);
    const googleFontsUrl =
      first && /^[a-zA-Z0-9\s-]+$/.test(first) && first.length < 48
        ? `https://fonts.googleapis.com/css2?family=${first.replace(/ /g, "+")}:wght@400;500;600;700&display=swap`
        : undefined;
    return {
      role: label,
      fontName: first ?? label,
      googleFontsUrl,
      cssStack: block.fontFamily,
      usage: block.guidance,
      sizes: "Scale from brief: headline display, body reading size, accent for labels and meta.",
      weight: "Use weights that match the stack; keep headline heavier than body.",
    };
  });

  const agentInstructions: string[] = [
    ...MOTIF_PLATFORM_AGENT_INSTRUCTIONS,
    "Use palette roles and typography stacks from this guide as the single source of truth for new UI.",
    ...brief.references.map((r) => `Reference: ${r}`),
    ...(brief.contrastWith
      ? [
          `Differentiation (${brief.contrastWith.title}): ${brief.contrastWith.paragraph}`,
        ]
      : []),
  ];

  const description = [brief.subtitle, brief.summary].filter(Boolean).join(" — ");

  return {
    aestheticName: brief.title,
    description: description || brief.summary,
    moodKeywords: brief.mood,
    colors,
    typography,
    avoid: brief.avoid,
    agentInstructions,
  };
}

/**
 * Returns a markdown string: agent-ready brand guide from parsed analysis JSON.
 * Never hardcodes brand tokens — reads only from `data`. Missing sections are omitted.
 */
export function generateMarkdown(data: unknown): string {
  const d = normalizeAgentGuideData(data);
  const lines: string[] = [];

  const name = d.aestheticName ?? "Brand guide";
  const desc = d.description ?? "";

  lines.push("---");
  lines.push("");
  lines.push(`# ${mdCell(name)}`);
  lines.push("");
  if (desc) {
    lines.push(`> ${mdCell(desc)}`);
    lines.push("");
  }
  if (d.moodKeywords?.length) {
    lines.push(`**Mood:** ${d.moodKeywords.map((m) => mdCell(m)).join(" · ")}`);
    lines.push("");
  }
  lines.push("---");
  lines.push("");
  lines.push("## For agents");
  lines.push(
    "You are building UI for a brand with a specific visual identity.",
  );
  lines.push("Use this document as your single source of truth.");
  lines.push(
    'Follow every rule below exactly. Treat "What to avoid" as hard ',
  );
  lines.push(
    "constraints — do not override them unless the user explicitly asks.",
  );
  lines.push("");
  lines.push("---");
  lines.push("");

  const colorRows = (d.colors ?? []).filter((c) => Boolean(c.hex));
  if (colorRows.length > 0) {
    lines.push("## Colors");
    lines.push("Use roles, never arbitrary hex values.");
    lines.push("");
    lines.push("| Role | Hex | Name | When to use |");
    lines.push("|------|-----|------|-------------|");
    for (const c of colorRows) {
      const role = c.role ? slugRole(c.role) : slugRole(c.name ?? "color");
      const hex = c.hex as string;
      const row = `| ${mdCell(role)} | ${mdCell(hex)} | ${mdCell(c.name ?? "—")} | ${mdCell(c.whenToUse ?? "—")} |`;
      lines.push(row);
    }
    lines.push("");
    lines.push(
      "Paste this into every project :root — do not change the variable names:",
    );
    lines.push("");
    lines.push("```css");

    const imports = new Set<string>();
    for (const t of d.typography ?? []) {
      if (t.googleFontsUrl?.trim()) {
        imports.add(`@import url('${t.googleFontsUrl.trim()}');`);
      } else if (t.fontName?.trim()) {
        imports.add(googleFontsCss2Import(t.fontName.trim()));
      }
    }
    for (const imp of imports) lines.push(imp);

    lines.push(":root {");
    for (const c of colorRows) {
      const role = c.role ? slugRole(c.role) : slugRole(c.name ?? "color");
      lines.push(`  --color-${role}: ${c.hex};`);
    }
    lines.push("}");
    lines.push("```");
    lines.push("");
    lines.push("---");
    lines.push("");
  }

  if (d.typography?.length) {
    lines.push("## Typography");
    lines.push("");
    for (const t of d.typography) {
      const title = [t.role, t.fontName].filter(Boolean).join(" — ");
      if (!title) continue;
      lines.push(`### ${mdCell(title)}`);
      lines.push("");
      if (t.googleFontsUrl?.trim()) {
        lines.push(`Load: ${t.googleFontsUrl.trim()}`);
        lines.push("");
      }
      if (t.cssStack?.trim()) {
        lines.push(`CSS: ${mdCell(t.cssStack.trim())}`);
        lines.push("");
      }
      if (t.usage?.trim()) {
        lines.push(`Use for: ${mdCell(t.usage.trim())}`);
        lines.push("");
      }
      if (t.sizes?.trim()) {
        lines.push(`Sizes: ${mdCell(t.sizes.trim())}`);
        lines.push("");
      }
      if (t.weight?.trim()) {
        lines.push(`Weight: ${mdCell(t.weight.trim())}`);
        lines.push("");
      }
    }
    lines.push("---");
    lines.push("");
  }

  if (d.layout && Object.values(d.layout).some(Boolean)) {
    lines.push("## Layout");
    const L = d.layout;
    if (L.maxWidth) lines.push(`- Max content width: ${mdCell(L.maxWidth)}`);
    if (L.baseUnit)
      lines.push(
        `- Spacing unit: ${mdCell(L.baseUnit)} — use multiples only (8, 16, 24, 32, 48, 64)`,
      );
    if (L.pattern) lines.push(`- Pattern: ${mdCell(L.pattern)}`);
    if (L.borderRadius) lines.push(`- Border radius: ${mdCell(L.borderRadius)}`);
    if (L.sectionPadding)
      lines.push(`- Section padding: ${mdCell(L.sectionPadding)}`);
    lines.push("");
    lines.push("---");
    lines.push("");
  }

  if (d.components && Object.values(d.components).some(Boolean)) {
    lines.push("## Component defaults");
    lines.push(
      "Build every component to these specs unless told otherwise.",
    );
    lines.push("");
    const C = d.components;
    if (C.primaryButton)
      lines.push(`**Primary button:** ${mdCell(C.primaryButton)}  `);
    if (C.card) lines.push(`**Card:** ${mdCell(C.card)}  `);
    if (C.input) lines.push(`**Input field:** ${mdCell(C.input)}  `);
    lines.push("");
    lines.push("---");
    lines.push("");
  }

  if (d.avoid?.length) {
    lines.push("## What to avoid");
    lines.push(
      "These are hard constraints. Do not use these patterns even if they ",
    );
    lines.push("seem appropriate.");
    lines.push("");
    for (const line of d.avoid) {
      lines.push(`- ${mdCell(line)}`);
    }
    lines.push("");
    lines.push("---");
    lines.push("");
  }

  if (d.agentInstructions?.length) {
    lines.push("## Agent instructions");
    lines.push("");
    d.agentInstructions.forEach((line, i) => {
      lines.push(`${i + 1}. ${mdCell(line)}`);
    });
    lines.push("");
    lines.push("---");
    lines.push("");
  }

  lines.push("*Generated by Motif — motif.app*");
  lines.push("");
  lines.push("---");
  lines.push("");
  return lines.join("\n");
}
