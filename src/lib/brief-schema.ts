import { z } from "zod";

const hex = z
  .string()
  .regex(/^#[0-9A-Fa-f]{6}$/, "Expected #RRGGBB hex color");

const colorSwatch = z.object({
  name: z.string().min(1).max(64),
  hex,
});

const typoRole = z.object({
  /** Directional font stack (e.g. "Fraunces, Georgia, serif" or "Inter, system-ui, sans-serif"). */
  fontFamily: z.string().min(1).max(160),
  exampleText: z.string().min(1).max(200),
  guidance: z.string().min(1).max(280),
});

export const aestheticBriefSchema = z.object({
  label: z.string().min(1).max(64).optional(),
  title: z.string().min(1).max(80),
  subtitle: z.string().max(160).optional(),
  summary: z.string().min(1).max(480),
  palette: z.array(colorSwatch).length(6),
  mood: z.array(z.string().min(1).max(48)).min(5).max(16),
  typography: z.object({
    headline: typoRole,
    body: typoRole,
    accent: typoRole,
  }),
  references: z.array(z.string().min(1).max(96)).min(4).max(14),
  avoid: z.array(z.string().min(1).max(200)).min(4).max(12),
  contrastWith: z
    .object({
      title: z.string().min(1).max(120),
      paragraph: z.string().min(1).max(900),
    })
    .optional(),
});

export type AestheticBrief = z.infer<typeof aestheticBriefSchema>;
