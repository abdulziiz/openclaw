import { createHash, randomUUID } from "node:crypto";
import { appendFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { LegalChunk, LegalDocument } from "./types.js";

export type LegalStore = { dataDir: string };

export function createStore(dataDir: string): LegalStore {
  return { dataDir };
}

function docsPath(s: LegalStore): string {
  return join(s.dataDir, "documents.jsonl");
}

function chunksPath(s: LegalStore): string {
  return join(s.dataDir, "chunks.jsonl");
}

async function ensureDir(s: LegalStore): Promise<void> {
  await mkdir(s.dataDir, { recursive: true });
}

async function readJsonl<T>(path: string): Promise<T[]> {
  try {
    const text = await readFile(path, "utf8");
    return text
      .split("\n")
      .filter((l) => l.trim().length > 0)
      .map((l) => JSON.parse(l) as T);
  } catch {
    return [];
  }
}

async function writeJsonl<T>(path: string, items: T[]): Promise<void> {
  await writeFile(path, items.map((i) => JSON.stringify(i)).join("\n") + "\n", "utf8");
}

export async function listDocuments(s: LegalStore): Promise<LegalDocument[]> {
  return readJsonl<LegalDocument>(docsPath(s));
}

export async function listChunks(s: LegalStore): Promise<LegalChunk[]> {
  return readJsonl<LegalChunk>(chunksPath(s));
}

export async function findDocumentBySerial(
  s: LegalStore,
  serial: string,
): Promise<LegalDocument | null> {
  const docs = await listDocuments(s);
  return docs.find((d) => d.serial === serial) ?? null;
}

export async function upsertDocument(s: LegalStore, doc: LegalDocument): Promise<void> {
  await ensureDir(s);
  const docs = await listDocuments(s);
  const idx = docs.findIndex((d) => d.serial === doc.serial);
  if (idx >= 0) {
    docs[idx] = doc;
    await writeJsonl(docsPath(s), docs);
  } else {
    await appendFile(docsPath(s), JSON.stringify(doc) + "\n", "utf8");
  }
}

export async function replaceChunks(
  s: LegalStore,
  docId: string,
  chunks: LegalChunk[],
): Promise<void> {
  await ensureDir(s);
  const existing = await listChunks(s);
  const kept = existing.filter((c) => c.docId !== docId);
  await writeJsonl(chunksPath(s), [...kept, ...chunks]);
}

export function newDocId(): string {
  return randomUUID();
}

export function pdfChecksum(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}
