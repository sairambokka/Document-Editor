import { NextRequest, NextResponse } from 'next/server';
import { getDocument } from '@/lib/documentStore';
import { Document, Paragraph, TextRun, Packer } from 'docx';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ documentId: string }> }
) {
  try {
    const { documentId } = await params;
    const document = getDocument(documentId);

    if (!document) {
      return NextResponse.json(
        { error: 'Document not found' },
        { status: 404 }
      );
    }

    // Fill placeholders in content
    let filledContent = document.content;
    document.placeholders.forEach((placeholder) => {
      if (placeholder.value) {
        // If key already includes brackets/braces (like "[_____________]"), use it directly
        if (placeholder.key.startsWith('[') || placeholder.key.startsWith('{') || placeholder.key.startsWith('<')) {
          const escapedKey = placeholder.key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const pattern = new RegExp(escapedKey, 'g');
          filledContent = filledContent.replace(pattern, placeholder.value);
        } else {
          const escapeRegex = (str: string) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const patterns = [
            new RegExp(`\\{\\{${escapeRegex(placeholder.key)}\\}\\}`, 'g'),
            new RegExp(`\\[${escapeRegex(placeholder.key)}\\]`, 'g'),
            new RegExp(`<${escapeRegex(placeholder.key)}>`, 'g'),
          ];
          patterns.forEach(pattern => {
            filledContent = filledContent.replace(pattern, placeholder.value);
          });
        }
      }
    });

    // Create a new Word document
    const paragraphs = filledContent.split('\n').map(line =>
      new Paragraph({
        children: [new TextRun(line || ' ')],
      })
    );

    const doc = new Document({
      sections: [{
        properties: {},
        children: paragraphs,
      }],
    });

    // Generate buffer
    const buffer = await Packer.toBuffer(doc);

    // Return as downloadable file
    return new NextResponse(buffer, {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'Content-Disposition': `attachment; filename="filled-${document.filename}"`,
      },
    });
  } catch (error) {
    console.error('Error generating document:', error);
    return NextResponse.json(
      { error: 'Failed to generate document' },
      { status: 500 }
    );
  }
}
