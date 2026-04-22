import type { AestheticBrief } from "@/lib/brief-schema";
import { briefToAgentGuideData, generateMarkdown } from "@/lib/generateMarkdown";

/**
 * Agent-ready markdown from a Motif aesthetic brief (wraps {@link generateMarkdown}).
 * Includes Motif platform chrome rules; see `docs/MOTIF_PLATFORM_FOR_AGENTS.md`.
 */
export function aestheticBriefToMarkdown(brief: AestheticBrief): string {
  return generateMarkdown(briefToAgentGuideData(brief));
}
