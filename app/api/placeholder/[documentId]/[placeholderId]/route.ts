import { NextRequest, NextResponse } from 'next/server';
import { updatePlaceholderValue } from '@/lib/documentStore';

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ documentId: string; placeholderId: string }> }
) {
  try {
    const { documentId, placeholderId } = await params;
    const { value } = await request.json();

    const success = updatePlaceholderValue(
      documentId,
      placeholderId,
      value
    );

    if (!success) {
      return NextResponse.json(
        { error: 'Document or placeholder not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error updating placeholder:', error);
    return NextResponse.json(
      { error: 'Failed to update placeholder' },
      { status: 500 }
    );
  }
}
