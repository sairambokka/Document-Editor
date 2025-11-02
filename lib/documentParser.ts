import mammoth from 'mammoth';
import { Placeholder } from '@/types/document';

export async function parseDocxFile(buffer: Buffer): Promise<{ content: string; htmlContent: string }> {
  try {
    // Extract plain text
    const textResult = await mammoth.extractRawText({ buffer });
    const content = textResult.value;

    // Extract HTML for preview
    const htmlResult = await mammoth.convertToHtml({ buffer });
    const htmlContent = htmlResult.value;

    return { content, htmlContent };
  } catch (error) {
    console.error('Error parsing DOCX:', error);
    throw new Error('Failed to parse document');
  }
}

export function detectPlaceholders(content: string): Placeholder[] {
  const placeholders: Placeholder[] = [];
  const patterns = [
    /\{\{([^}]+)\}\}/g,  // {{name}}
    /\[([A-Za-z][A-Za-z0-9\s_]*)\]/g,  // [Name] or [NAME] or [Name With Spaces]
    /<([A-Za-z][A-Za-z0-9\s_]*)>/g,  // <Name> or <NAME> or <Name With Spaces>
  ];

  const seen = new Set<string>();
  const seenUnderscores = new Map<string, number>(); // Track underscore placeholders by context

  patterns.forEach(pattern => {
    let match;
    while ((match = pattern.exec(content)) !== null) {
      const key = match[1].trim();

      // Skip empty or whitespace-only placeholders
      if (!key) continue;

      // Get context (150 chars before for better context analysis)
      const matchIndex = match.index;
      const contextStart = Math.max(0, matchIndex - 150);
      const contextEnd = Math.min(content.length, matchIndex + match[0].length + 50);
      const context = content.substring(contextStart, contextEnd);

      // Handle underscore-only placeholders specially
      if (/^_+$/.test(key)) {
        // Extract meaningful name from surrounding context
        const contextKey = extractKeyFromContext(context, content, matchIndex);

        // Create unique identifier for this underscore placeholder
        const uniqueKey = contextKey || `blank_${seenUnderscores.size + 1}`;

        if (seenUnderscores.has(uniqueKey)) {
          // Already seen this specific underscore placeholder
          continue;
        }
        seenUnderscores.set(uniqueKey, matchIndex);

        const type = determineType(uniqueKey);

        placeholders.push({
          id: `placeholder-${placeholders.length + 1}`,
          key: match[0], // Store the full match like "[_____________]"
          displayName: formatDisplayName(uniqueKey),
          value: '',
          type,
          context,
        });
        continue;
      }

      // Skip if we've already seen this placeholder
      if (seen.has(key)) continue;
      seen.add(key);

      // Determine placeholder type based on key name
      const type = determineType(key);

      placeholders.push({
        id: `placeholder-${placeholders.length + 1}`,
        key,
        displayName: formatDisplayName(key),
        value: '',
        type,
        context,
      });
    }
  });

  return placeholders;
}

function extractKeyFromContext(context: string, fullContent: string, matchIndex: number): string {
  // Look for quoted labels before the placeholder like ("Purchase Amount")
  const quotedMatch = context.match(/\("([^"]+)"\)\s*$/);
  if (quotedMatch) {
    return quotedMatch[1];
  }

  // Look for patterns like "Post-Money Valuation Cap" is $[___]
  const labelMatch = context.match(/["']([^"']+)["']\s+is\s+\$?\s*$/i);
  if (labelMatch) {
    return labelMatch[1];
  }

  // Look for patterns right before like "Cap" is $[___]
  const simpleMatch = context.match(/(\w+(?:\s+\w+)*)\s+is\s+\$?\s*$/i);
  if (simpleMatch) {
    return simpleMatch[1];
  }

  return '';
}

function determineType(key: string): Placeholder['type'] {
  const lowerKey = key.toLowerCase();
  if (lowerKey.includes('date') || lowerKey.includes('time')) {
    return 'date';
  } else if (lowerKey.includes('email')) {
    return 'email';
  } else if (lowerKey.includes('amount') || lowerKey.includes('price') ||
             lowerKey.includes('number') || lowerKey.includes('valuation') ||
             lowerKey.includes('cap')) {
    return 'number';
  }
  return 'text';
}

function formatDisplayName(key: string): string {
  // If already in mixed case (contains both upper and lower), just clean it up
  if (/[a-z]/.test(key) && /[A-Z]/.test(key)) {
    return key.trim();
  }

  // Otherwise convert snake_case or SCREAMING_SNAKE_CASE to Title Case
  return key
    .replace(/_/g, ' ')
    .toLowerCase()
    .split(' ')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export function fillPlaceholders(content: string, placeholders: Placeholder[]): string {
  let filledContent = content;

  placeholders.forEach(placeholder => {
    if (placeholder.value) {
      // If key already includes brackets/braces (like "[_____________]"), use it directly
      if (placeholder.key.startsWith('[') || placeholder.key.startsWith('{') || placeholder.key.startsWith('<')) {
        const escapedKey = placeholder.key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const pattern = new RegExp(escapedKey, 'g');
        filledContent = filledContent.replace(pattern, placeholder.value);
      } else {
        // Replace all patterns that might match this placeholder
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

  return filledContent;
}

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
