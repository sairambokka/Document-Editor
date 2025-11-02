export interface Placeholder {
  id: string;
  key: string;
  displayName: string;
  value: string;
  type: 'text' | 'number' | 'date' | 'email';
  context: string; // Surrounding text for AI context
}

export interface ParsedDocument {
  id: string;
  filename: string;
  content: string;
  htmlContent: string;
  placeholders: Placeholder[];
  uploadedAt: Date;
}

export interface ChatMessage {
  role: 'assistant' | 'user' | 'system';
  content: string;
  placeholderId?: string;
}

export interface DocumentStore {
  [documentId: string]: ParsedDocument;
}

export interface FilledDocument extends ParsedDocument {
  filledContent: string;
  filledHtmlContent: string;
}
