import { ParsedDocument, DocumentStore } from '@/types/document';

// In-memory store for documents (in production, use a database)
const documentStore: DocumentStore = {};

export function saveDocument(document: ParsedDocument): void {
  documentStore[document.id] = document;
}

export function getDocument(id: string): ParsedDocument | null {
  return documentStore[id] || null;
}

export function updatePlaceholderValue(documentId: string, placeholderId: string, value: string): boolean {
  const document = documentStore[documentId];
  if (!document) return false;

  const placeholder = document.placeholders.find(p => p.id === placeholderId);
  if (!placeholder) return false;

  placeholder.value = value;
  return true;
}

export function getAllDocuments(): ParsedDocument[] {
  return Object.values(documentStore);
}
