export type LegalDocument = {
  docId: string;
  serial: string;
  title: string;
  sourceUrl: string;
  pdfUrl: string | null;
  statuteType: string | null;
  category: string | null;
  status: string | null;
  issuanceTool: string | null;
  issueDateHijri: string | null;
  publishDateHijri: string | null;
  summary: string | null;
  checksum: string | null;
  ingestedAt: string;
};

export type LegalChunk = {
  chunkId: string;
  docId: string;
  articleNo: string | null;
  chunkOrder: number;
  chunkText: string;
  tokenCount: number;
};

export type SearchResult = {
  chunk: LegalChunk;
  doc: LegalDocument;
  score: number;
};
