const PDF_API_BASE = "https://laws-gateway.moj.gov.sa/apis/legislations/v1/export-statute/full/pdf";

const FETCH_HEADERS: Record<string, string> = {
  "User-Agent": "OpenClaw/1.0 Saudi Legal RAG",
  Accept: "text/html,application/xhtml+xml,application/pdf",
  "Accept-Language": "ar,en;q=0.9",
};

export type PageMetadata = {
  serial: string;
  title: string | null;
  statuteType: string | null;
  category: string | null;
  status: string | null;
  issuanceTool: string | null;
  issueDateHijri: string | null;
  publishDateHijri: string | null;
  summary: string | null;
};

export function parseSerial(url: string): string {
  // Handles: https://laws.moj.gov.sa/legislation/<serial>
  // Serial may be URL-encoded (base64url with == or similar)
  const m = url.match(/\/legislation\/([^/?#\s]+)/);
  if (!m) throw new Error(`Cannot parse legislation serial from URL: ${url}`);
  try {
    return decodeURIComponent(m[1]);
  } catch {
    return m[1];
  }
}

export function buildPdfUrl(serial: string): string {
  return `${PDF_API_BASE}?Serial=${encodeURIComponent(serial)}`;
}

function extractMetaContent(html: string, name: string): string | null {
  const re = new RegExp(
    `<meta[^>]+(?:name|property)=["']${escapeRe(name)}["'][^>]+content=["']([^"']+)["']`,
    "i",
  );
  const m = html.match(re);
  if (m) return m[1].trim();
  const re2 = new RegExp(
    `<meta[^>]+content=["']([^"']+)["'][^>]+(?:name|property)=["']${escapeRe(name)}["']`,
    "i",
  );
  const m2 = html.match(re2);
  return m2 ? m2[1].trim() : null;
}

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function stripTags(s: string): string {
  return s.replace(/<[^>]+>/g, "").trim();
}

// Looks for an Arabic/English label followed by a sibling element value in HTML
function extractLabeledValue(html: string, ...labels: string[]): string | null {
  for (const label of labels) {
    const escaped = escapeRe(label);
    // Pattern: label inside element then value in next element
    const m = html.match(new RegExp(`${escaped}[^<]{0,50}<[^>]+>([^<]{1,200})<`, "i"));
    if (m) {
      const val = m[1].trim();
      if (val) return val;
    }
    // Pattern: label followed by colon then value text
    const m2 = html.match(
      new RegExp(`${escaped}[^<]{0,10}[::]\\s*([\\u0600-\\u06FF\\w\\s،]{1,100})`),
    );
    if (m2) {
      const val = m2[1].trim();
      if (val) return val;
    }
  }
  return null;
}

export async function fetchPageMetadata(url: string): Promise<PageMetadata> {
  const serial = parseSerial(url);
  const res = await fetch(url, { headers: FETCH_HEADERS });
  if (!res.ok) {
    throw new Error(`Failed to fetch legislation page (HTTP ${res.status}): ${url}`);
  }
  const html = await res.text();

  const titleFromOg = extractMetaContent(html, "og:title") ?? extractMetaContent(html, "title");
  const titleFromTag = (() => {
    const m = html.match(/<title[^>]*>([^<]+)<\/title>/i);
    if (!m) return null;
    // Remove site suffix like " | البوابة القانونية"
    return (
      m[1]
        .replace(/\s*\|.+$/, "")
        .replace(/\s*[-–].+$/, "")
        .trim() || null
    );
  })();

  return {
    serial,
    title: titleFromOg ?? titleFromTag ?? null,
    statuteType: extractLabeledValue(html, "نوع التشريع", "Legislation Type"),
    category: extractLabeledValue(html, "التصنيف", "Category", "Classification"),
    status: extractLabeledValue(html, "حالة التشريع", "Status"),
    issuanceTool: extractLabeledValue(html, "أداة الإصدار", "Issuance Tool"),
    issueDateHijri: extractLabeledValue(html, "تاريخ الإصدار", "Issue Date"),
    publishDateHijri: extractLabeledValue(html, "تاريخ النشر", "Publish Date"),
    summary:
      stripTags(extractMetaContent(html, "description") ?? "") ||
      extractLabeledValue(html, "الملخص", "Summary") ||
      null,
  };
}

export async function fetchPdfBytes(pdfUrl: string): Promise<Uint8Array> {
  const res = await fetch(pdfUrl, { headers: FETCH_HEADERS });
  if (!res.ok) {
    throw new Error(`Failed to fetch PDF (HTTP ${res.status}): ${pdfUrl}`);
  }
  const buf = await res.arrayBuffer();
  return new Uint8Array(buf);
}
