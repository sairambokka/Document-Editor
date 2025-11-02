import { NextRequest, NextResponse } from 'next/server';
import OpenAI from 'openai';

const openai = process.env.OPENAI_API_KEY
  ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
  : null;

export async function POST(request: NextRequest) {
  try {
    if (!openai) {
      return NextResponse.json(
        { suggestion: '' },
        { status: 200 }
      );
    }

    const { placeholderName, placeholderKey, context, type } = await request.json();

    const prompt = `You are helping someone fill in a legal document. The current placeholder is "${placeholderName}" (key: ${placeholderKey}).

Context from the document:
"${context}"

Placeholder type: ${type}

Based on this context, provide a brief, helpful suggestion for what value might be appropriate for this placeholder. Be concise (1-2 sentences) and provide a realistic example if applicable.

Your suggestion:`;

    const completion = await openai.chat.completions.create({
      model: 'gpt-3.5-turbo',
      messages: [
        {
          role: 'system',
          content: 'You are a helpful assistant that provides suggestions for filling legal document placeholders. Be concise and practical.',
        },
        {
          role: 'user',
          content: prompt,
        },
      ],
      max_tokens: 100,
      temperature: 0.7,
    });

    const suggestion = completion.choices[0]?.message?.content?.trim() || '';

    return NextResponse.json({ suggestion });
  } catch (error) {
    console.error('Error generating suggestion:', error);
    return NextResponse.json({ suggestion: '' }, { status: 200 });
  }
}
