import type { AnyAgentTool } from "openclaw/plugin-sdk/plugin-entry";
import { Type } from "typebox";
import { renderSearchResults } from "./citation.js";
import type { ResolvedSaudiLegalRagConfig } from "./config.js";
import { searchChunks } from "./retrieval.js";
import { createStore, listChunks, listDocuments } from "./store.js";

const Schema = Type.Object(
  {
    query: Type.String({
      minLength: 1,
      description: "الاستعلام القانوني بالعربية أو الإنجليزية",
    }),
    statute_type: Type.Optional(
      Type.String({
        description: "تصفية حسب نوع التشريع (مثال: نظام، لائحة، قرار، تعميم)",
      }),
    ),
    status: Type.Optional(
      Type.String({
        description: "تصفية حسب حالة التشريع (مثال: ساري، ملغى)",
      }),
    ),
    category: Type.Optional(
      Type.String({
        description: "تصفية حسب التصنيف الموضوعي",
      }),
    ),
    max_results: Type.Optional(
      Type.Integer({
        minimum: 1,
        maximum: 20,
        description: "الحد الأقصى لعدد النتائج (الافتراضي من الإعدادات)",
      }),
    ),
  },
  { additionalProperties: false },
);

export function createLegalSearchTool(config: ResolvedSaudiLegalRagConfig): AnyAgentTool {
  const store = createStore(config.dataDir);

  return {
    name: "legal_search",
    label: "Saudi Legal Search",
    description:
      "يبحث في قاعدة البيانات القانونية السعودية المُدرجة ويُعيد المقاطع الأكثر صلة بالاستعلام مع الاستشهاد بالمصدر. " +
      "استخدم هذه الأداة دائماً قبل الإجابة على أسئلة تتعلق بالأنظمة واللوائح السعودية. " +
      "إذا لم تُعِد الأداة نتائج كافية، أفد المستخدم بذلك صراحةً بدلاً من الإجابة من الذاكرة.",
    parameters: Schema,
    execute: async (_id, rawParams) => {
      const p = rawParams as {
        query: string;
        statute_type?: string;
        status?: string;
        category?: string;
        max_results?: number;
      };

      const [chunks, docs] = await Promise.all([listChunks(store), listDocuments(store)]);

      if (chunks.length === 0) {
        return {
          content: [
            {
              type: "text" as const,
              text: "قاعدة البيانات القانونية فارغة. استخدم أداة legal_ingest لإدراج التشريعات أولاً.",
            },
          ],
          details: { resultsCount: 0, totalChunks: 0, totalDocs: 0 },
        };
      }

      const results = searchChunks(chunks, docs, {
        query: p.query,
        maxResults: p.max_results ?? config.maxSearchResults,
        filters:
          (p.statute_type ?? p.status ?? p.category)
            ? {
                ...(p.statute_type ? { statuteType: p.statute_type } : {}),
                ...(p.status ? { status: p.status } : {}),
                ...(p.category ? { category: p.category } : {}),
              }
            : undefined,
      });

      return {
        content: [{ type: "text" as const, text: renderSearchResults(results) }],
        details: {
          resultsCount: results.length,
          totalChunks: chunks.length,
          totalDocs: docs.length,
        },
      };
    },
  };
}
