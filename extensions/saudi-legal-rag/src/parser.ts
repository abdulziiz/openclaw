import type { PdfEngine } from "clawpdf";
import type { LegalChunk } from "./types.js";

const MAX_TEXT_CHARS = 500_000;

// Matches Arabic article/chapter/section headers and English equivalents
const ARTICLE_RE =
  /(?:^|\n)((?:المادة|الباب|الفصل|Article|Chapter|Section)\s+[؀-ۿ٠-٩0-9()A-Za-z‌‍]+[.:)]*)/gm;

let enginePromise: Promise<PdfEngine> | null = null;

async function loadEngine(): Promise<PdfEngine> {
  if (!enginePromise) {
    enginePromise = import("clawpdf")
      .then(({ createEngine }) => createEngine())
      .catch((err) => {
        enginePromise = null;
        throw new Error("PDF engine (clawpdf) failed to load", { cause: err });
      });
  }
  return enginePromise;
}

export async function extractPdfText(bytes: Uint8Array): Promise<string> {
  const engine = await loadEngine();
  const pdf = await engine.open(bytes);
  const result = await pdf.extract({ mode: "text", maxTextChars: MAX_TEXT_CHARS });
  return result.text;
}

type TextPart = { articleNo: string | null; text: string };

function splitByArticles(text: string): TextPart[] {
  const matches = [...text.matchAll(ARTICLE_RE)];
  if (matches.length < 2) return [{ articleNo: null, text }];

  const parts: TextPart[] = [];
  const firstIdx = matches[0].index ?? 0;
  if (firstIdx > 200) {
    // Preamble before first article
    parts.push({ articleNo: null, text: text.slice(0, firstIdx) });
  }
  for (let i = 0; i < matches.length; i++) {
    const m = matches[i];
    const start = m.index ?? 0;
    const end = i + 1 < matches.length ? (matches[i + 1].index ?? text.length) : text.length;
    parts.push({ articleNo: (m[1] ?? "").trim(), text: text.slice(start, end) });
  }
  return parts;
}

function splitBySize(text: string, maxTokens: number): string[] {
  // ~3.5 chars per Arabic token
  const maxChars = maxTokens * 4;
  if (text.length <= maxChars) return [text];

  const chunks: string[] = [];
  let start = 0;
  while (start < text.length) {
    let end = Math.min(start + maxChars, text.length);
    if (end < text.length) {
      const nl = text.lastIndexOf("\n", end);
      if (nl > start + Math.floor(maxChars / 2)) end = nl;
    }
    chunks.push(text.slice(start, end));
    start = end;
  }
  return chunks;
}

function estimateTokens(text: string): number {
  return Math.ceil(text.length / 3.5);
}

export function splitIntoChunks(text: string, docId: string, maxChunkTokens: number): LegalChunk[] {
  const parts = splitByArticles(text);
  const chunks: LegalChunk[] = [];
  let order = 0;

  for (const part of parts) {
    const subTexts = splitBySize(part.text, maxChunkTokens);
    for (const subText of subTexts) {
      const trimmed = subText.trim();
      if (!trimmed) continue;
      chunks.push({
        chunkId: `${docId}-${order}`,
        docId,
        articleNo: part.articleNo,
        chunkOrder: order++,
        chunkText: trimmed,
        tokenCount: estimateTokens(trimmed),
      });
    }
  }
  return chunks;
}
