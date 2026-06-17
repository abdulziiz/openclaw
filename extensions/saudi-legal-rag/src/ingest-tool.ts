import type { AnyAgentTool } from "openclaw/plugin-sdk/plugin-entry";
import { Type } from "typebox";
import type { ResolvedSaudiLegalRagConfig } from "./config.js";
import { buildPdfUrl, fetchPageMetadata, fetchPdfBytes, parseSerial } from "./fetcher.js";
import { extractPdfText, splitIntoChunks } from "./parser.js";
import {
  createStore,
  findDocumentBySerial,
  newDocId,
  pdfChecksum,
  replaceChunks,
  upsertDocument,
} from "./store.js";
import type { LegalDocument } from "./types.js";

const Schema = Type.Object(
  {
    url: Type.String({
      minLength: 10,
      description:
        "رابط صفحة التشريع على البوابة القانونية. مثال: https://laws.moj.gov.sa/legislation/0ztzQTuBqk4Peo8h35iqUA==",
    }),
  },
  { additionalProperties: false },
);

export function createLegalIngestTool(config: ResolvedSaudiLegalRagConfig): AnyAgentTool {
  const store = createStore(config.dataDir);

  return {
    name: "legal_ingest",
    label: "Saudi Legal Ingest",
    description:
      "يُدرج تشريعاً سعودياً من البوابة القانونية (laws.moj.gov.sa) في قاعدة البيانات القانونية المحلية. " +
      "يجب تمرير رابط صفحة التشريع الكاملة. يُنزّل النص من PDF ويُقسّمه إلى مقاطع للبحث.",
    parameters: Schema,
    execute: async (_id, rawParams) => {
      const { url } = rawParams as { url: string };

      const serial = parseSerial(url.trim());
      const pdfUrl = buildPdfUrl(serial);

      const [meta, pdfBytes] = await Promise.all([
        fetchPageMetadata(url.trim()),
        fetchPdfBytes(pdfUrl),
      ]);

      const checksum = pdfChecksum(pdfBytes);
      const existing = await findDocumentBySerial(store, serial);

      if (existing?.checksum === checksum) {
        return {
          content: [
            {
              type: "text" as const,
              text: `التشريع "${existing.title}" محدّث بالفعل (تم الإدراج: ${existing.ingestedAt}).`,
            },
          ],
          details: { alreadyCurrent: true, docId: existing.docId, title: existing.title },
        };
      }

      const docId = existing?.docId ?? newDocId();
      const text = await extractPdfText(pdfBytes);
      const chunks = splitIntoChunks(text, docId, config.maxChunkTokens);

      const doc: LegalDocument = {
        docId,
        serial,
        title: meta.title ?? serial,
        sourceUrl: url.trim(),
        pdfUrl,
        statuteType: meta.statuteType,
        category: meta.category,
        status: meta.status,
        issuanceTool: meta.issuanceTool,
        issueDateHijri: meta.issueDateHijri,
        publishDateHijri: meta.publishDateHijri,
        summary: meta.summary,
        checksum,
        ingestedAt: new Date().toISOString(),
      };

      await upsertDocument(store, doc);
      await replaceChunks(store, docId, chunks);

      const lines = [
        `تم إدراج: **${doc.title}**`,
        doc.statuteType ? `النوع: ${doc.statuteType}` : null,
        doc.status ? `الحالة: ${doc.status}` : null,
        doc.issueDateHijri ? `تاريخ الإصدار: ${doc.issueDateHijri}` : null,
        `عدد المقاطع: ${chunks.length}`,
        `المعرّف: ${docId}`,
      ].filter((l): l is string => l !== null);

      return {
        content: [{ type: "text" as const, text: lines.join("\n") }],
        details: { docId, title: doc.title, chunkCount: chunks.length, alreadyCurrent: false },
      };
    },
  };
}
