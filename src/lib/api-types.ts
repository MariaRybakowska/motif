import type { AestheticBrief } from "@/lib/brief-schema";

export type AnalyzeResponse = {
  brief: AestheticBrief;
  debug: {
    screenshotAvailable: boolean;
    screenshotPngBase64?: string;
    screenshotFinalUrl?: string;
    model?: string;
    warnings: string[];
  };
};
