import type { LegalChunk, LegalDocument, SearchResult } from "./types.js";

// BM25 parameters
const K1 = 1.2;
const B = 0.75;

export type SearchFilters = {
  statuteType?: string;
  status?: string;
  category?: string;
};

export type SearchParams = {
  query: string;
  filters?: SearchFilters;
  maxResults: number;
};

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^؀-ۿ٠-٩0-9A-z\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 1);
}

function termFrequencies(tokens: string[]): Map<string, number> {
  const tf = new Map<string, number>();
  for (const t of tokens) tf.set(t, (tf.get(t) ?? 0) + 1);
  return tf;
}

export function searchChunks(
  chunks: LegalChunk[],
  docs: LegalDocument[],
  params: SearchParams,
): SearchResult[] {
  const docMap = new Map(docs.map((d) => [d.docId, d]));

  const candidates = params.filters
    ? chunks.filter((c) => {
        const d = docMap.get(c.docId);
        if (!d) return false;
        const f = params.filters!;
        if (f.statuteType && d.statuteType !== f.statuteType) return false;
        if (f.status && d.status !== f.status) return false;
        if (f.category && d.category !== f.category) return false;
        return true;
      })
    : chunks;

  if (candidates.length === 0) return [];

  const queryTokens = tokenize(params.query);
  if (queryTokens.length === 0) return [];

  const tokenized = candidates.map((c) => tokenize(c.chunkText));
  const totalLen = tokenized.reduce((s, t) => s + t.length, 0);
  const avgLen = totalLen / tokenized.length;

  // IDF for each query term
  const N = candidates.length;
  const idf = new Map<string, number>();
  for (const term of queryTokens) {
    const df = tokenized.filter((ts) => ts.includes(term)).length;
    idf.set(term, Math.log((N - df + 0.5) / (df + 0.5) + 1));
  }

  const scored = candidates.map((chunk, i) => {
    const tf = termFrequencies(tokenized[i]);
    const dl = tokenized[i].length;
    const norm = avgLen > 0 ? dl / avgLen : 1;
    let score = 0;
    for (const term of queryTokens) {
      const f = tf.get(term) ?? 0;
      if (f === 0) continue;
      const termIdf = idf.get(term) ?? 0;
      score += termIdf * ((f * (K1 + 1)) / (f + K1 * (1 - B + B * norm)));
    }
    return { chunk, score };
  });

  return scored
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, params.maxResults)
    .map(({ chunk, score }) => ({ chunk, doc: docMap.get(chunk.docId)!, score }));
}
