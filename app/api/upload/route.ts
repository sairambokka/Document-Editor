import { NextRequest, NextResponse } from 'next/server';
import { parseDocxFile, detectPlaceholders } from '@/lib/documentParser';
import { saveDocument } from '@/lib/documentStore';
import { ParsedDocument } from '@/types/document';
import { randomBytes } from 'crypto';

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File;

    if (!file) {
      return NextResponse.json(
        { error: 'No file provided' },
        { status: 400 }
      );
    }

    if (!file.name.endsWith('.docx')) {
      return NextResponse.json(
        { error: 'Only .docx files are supported' },
        { status: 400 }
      );
    }

    // Check file size (max 10MB)
    if (file.size > 10 * 1024 * 1024) {
      return NextResponse.json(
        { error: 'File size must be less than 10MB' },
        { status: 400 }
      );
    }

    // Convert file to buffer
    const buffer = Buffer.from(await file.arrayBuffer());

    // Parse the document
    const { content, htmlContent } = await parseDocxFile(buffer);

    // Detect placeholders
    const placeholders = detectPlaceholders(content);

    if (placeholders.length === 0) {
      return NextResponse.json(
        { error: 'No placeholders found in the document. Please use {{name}}, [NAME], or <NAME> format.' },
        { status: 400 }
      );
    }

    // Create document object
    const documentId = randomBytes(16).toString('hex');
    const document: ParsedDocument = {
      id: documentId,
      filename: file.name,
      content,
      htmlContent,
      placeholders,
      uploadedAt: new Date(),
    };

    // Save to store
    saveDocument(document);

    return NextResponse.json({
      documentId,
      placeholderCount: placeholders.length,
      message: 'Document uploaded successfully',
    });
  } catch (error) {
    console.error('Upload error:', error);
    return NextResponse.json(
      { error: 'Failed to process document' },
      { status: 500 }
    );
  }
}
