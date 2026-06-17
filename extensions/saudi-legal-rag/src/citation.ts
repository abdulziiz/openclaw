import type { LegalChunk, LegalDocument, SearchResult } from "./types.js";

export function formatCitation(doc: LegalDocument, chunk: LegalChunk): string {
  const parts: string[] = [`**${doc.title}**`];
  if (doc.statuteType || doc.status) {
    const inner = [doc.statuteType, doc.status].filter(Boolean).join("، ");
    parts.push(`(${inner})`);
  }
  if (chunk.articleNo) parts.push(`— ${chunk.articleNo}`);
  return parts.join(" ");
}

export function formatSourceLinks(doc: LegalDocument): string {
  const links = [`[صفحة التشريع](${doc.sourceUrl})`];
  if (doc.pdfUrl) links.push(`[PDF](${doc.pdfUrl})`);
  return links.join(" | ");
}

export function renderSearchResults(results: SearchResult[]): string {
  if (results.length === 0) {
    return "لم يتم العثور على نتائج ذات صلة في قاعدة البيانات القانونية المُدرجة.";
  }
  return results
    .map((r, i) => {
      const citation = formatCitation(r.doc, r.chunk);
      const links = formatSourceLinks(r.doc);
      return [
        `### نتيجة ${i + 1}: ${citation}`,
        "",
        r.chunk.chunkText,
        "",
        `*المصدر: ${links}*`,
      ].join("\n");
    })
    .join("\n\n---\n\n");
}
