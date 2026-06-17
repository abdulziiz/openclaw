import { homedir } from "node:os";
import { join } from "node:path";

export type ResolvedSaudiLegalRagConfig = {
  dataDir: string;
  maxChunkTokens: number;
  maxSearchResults: number;
};

export function resolveSaudiLegalRagConfig(
  raw: Record<string, unknown> | undefined,
): ResolvedSaudiLegalRagConfig {
  const r = raw ?? {};
  return {
    dataDir:
      typeof r.dataDir === "string" && r.dataDir.length > 0
        ? r.dataDir
        : join(homedir(), ".openclaw", "data", "saudi-legal-rag"),
    maxChunkTokens:
      typeof r.maxChunkTokens === "number" && Number.isInteger(r.maxChunkTokens)
        ? Math.max(100, Math.min(4000, r.maxChunkTokens))
        : 500,
    maxSearchResults:
      typeof r.maxSearchResults === "number" && Number.isInteger(r.maxSearchResults)
        ? Math.max(1, Math.min(50, r.maxSearchResults))
        : 5,
  };
}
