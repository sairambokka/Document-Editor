'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { ChatMessage, ParsedDocument, Placeholder } from '@/types/document';

export default function ChatPage() {
  const params = useParams();
  const router = useRouter();
  const documentId = params.documentId as string;

  const [document, setDocument] = useState<ParsedDocument | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [currentPlaceholder, setCurrentPlaceholder] = useState<Placeholder | null>(null);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchDocument();
  }, [documentId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const fetchDocument = async () => {
    try {
      const response = await fetch(`/api/document/${documentId}`);
      if (!response.ok) {
        throw new Error('Document not found');
      }
      const data = await response.json();
      setDocument(data);

      // Find first unfilled placeholder
      const nextPlaceholder = data.placeholders.find((p: Placeholder) => !p.value);
      if (nextPlaceholder) {
        setCurrentPlaceholder(nextPlaceholder);

        // Create a comprehensive list of all fields
        const fieldsList = data.placeholders.map((p: Placeholder) => `• **${p.displayName}**`).join('\n');

        setMessages([
          {
            role: 'assistant',
            content: `Hi! I've analyzed your document **"${data.filename}"** and found **${data.placeholders.length} placeholders** that need to be filled.`,
          },
          {
            role: 'assistant',
            content: `Here are all the fields I'll help you complete:\n\n${fieldsList}\n\nI'll guide you through each field one by one. You can also skip any field and come back to it later.`,
          },
          {
            role: 'assistant',
            content: `Let's start! What should I use for **${nextPlaceholder.displayName}**?`,
            placeholderId: nextPlaceholder.id,
          },
        ]);
      } else {
        setMessages([
          {
            role: 'assistant',
            content: 'All placeholders have been filled! Click "Preview & Download" to see your document.',
          },
        ]);
      }
      setLoading(false);
    } catch (error) {
      console.error('Error fetching document:', error);
      router.push('/');
    }
  };

  const getSuggestion = async (placeholder: Placeholder): Promise<string> => {
    try {
      const response = await fetch('/api/suggest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          placeholderName: placeholder.displayName,
          placeholderKey: placeholder.key,
          context: placeholder.context,
          type: placeholder.type,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        return data.suggestion;
      }
    } catch (error) {
      console.error('Error getting suggestion:', error);
    }
    return '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || !currentPlaceholder) return;

    const userMessage: ChatMessage = {
      role: 'user',
      content: input.trim(),
    };

    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setProcessing(true);

    try {
      // Update placeholder value
      const response = await fetch(`/api/placeholder/${documentId}/${currentPlaceholder.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ value: input.trim() }),
      });

      if (!response.ok) {
        throw new Error('Failed to update placeholder');
      }

      // Update local document state
      const updatedPlaceholders = document!.placeholders.map(p =>
        p.id === currentPlaceholder.id ? { ...p, value: input.trim() } : p
      );

      setDocument({ ...document!, placeholders: updatedPlaceholders });

      // Find next unfilled placeholder
      const nextPlaceholder = updatedPlaceholders.find(p => !p.value);

      if (nextPlaceholder) {
        setCurrentPlaceholder(nextPlaceholder);

        // Get AI suggestion for next placeholder
        const suggestion = await getSuggestion(nextPlaceholder);

        const assistantMessage: ChatMessage = {
          role: 'assistant',
          content: suggestion
            ? `Great! Next, what should I use for **${nextPlaceholder.displayName}**?\n\nSuggestion: ${suggestion}`
            : `Great! Next, what should I use for **${nextPlaceholder.displayName}**?`,
          placeholderId: nextPlaceholder.id,
        };

        setMessages(prev => [...prev, assistantMessage]);
      } else {
        // All done
        const assistantMessage: ChatMessage = {
          role: 'assistant',
          content: 'Perfect! All placeholders have been filled. You can now preview and download your document.',
        };

        setMessages(prev => [...prev, assistantMessage]);
        setCurrentPlaceholder(null);
      }
    } catch (error) {
      console.error('Error:', error);
      const errorMessage: ChatMessage = {
        role: 'assistant',
        content: 'Sorry, there was an error. Please try again.',
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setProcessing(false);
    }
  };

  const handleSkip = async () => {
    if (!currentPlaceholder) return;

    const skipMessage: ChatMessage = {
      role: 'user',
      content: '[Skipped]',
    };

    setMessages(prev => [...prev, skipMessage]);

    // Find next unfilled placeholder (excluding current one)
    const nextPlaceholder = document!.placeholders.find(
      p => p.id !== currentPlaceholder.id && !p.value
    );

    if (nextPlaceholder) {
      setCurrentPlaceholder(nextPlaceholder);

      const assistantMessage: ChatMessage = {
        role: 'assistant',
        content: `Okay, we'll come back to that. What should I use for **${nextPlaceholder.displayName}**?`,
        placeholderId: nextPlaceholder.id,
      };

      setMessages(prev => [...prev, assistantMessage]);
    } else {
      const assistantMessage: ChatMessage = {
        role: 'assistant',
        content: 'You can preview your document now, or go back to fill the skipped fields.',
      };

      setMessages(prev => [...prev, assistantMessage]);
      setCurrentPlaceholder(null);
    }
  };

  const goToPreview = () => {
    router.push(`/preview/${documentId}`);
  };

  const getFilledContent = () => {
    if (!document) return '';
    let content = document.content;
    const escapeRegex = (str: string) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

    document.placeholders.forEach((placeholder: Placeholder) => {
      if (placeholder.value) {
        // If key already includes brackets/braces (like "[_____________]"), use it directly
        if (placeholder.key.startsWith('[') || placeholder.key.startsWith('{') || placeholder.key.startsWith('<')) {
          const escapedKey = escapeRegex(placeholder.key);
          const pattern = new RegExp(escapedKey, 'g');
          content = content.replace(pattern, `[${placeholder.value}]`);
        } else {
          const patterns = [
            new RegExp(`\\{\\{${escapeRegex(placeholder.key)}\\}\\}`, 'g'),
            new RegExp(`\\[${escapeRegex(placeholder.key)}\\]`, 'g'),
            new RegExp(`<${escapeRegex(placeholder.key)}>`, 'g'),
          ];
          patterns.forEach(pattern => {
            content = content.replace(pattern, `[${placeholder.value}]`);
          });
        }
      } else {
        // Highlight unfilled placeholders
        if (placeholder.key.startsWith('[') || placeholder.key.startsWith('{') || placeholder.key.startsWith('<')) {
          const escapedKey = escapeRegex(placeholder.key);
          const pattern = new RegExp(escapedKey, 'g');
          content = content.replace(pattern, `[UNFILLED: ${placeholder.key}]`);
        } else {
          const patterns = [
            { regex: new RegExp(`\\{\\{${escapeRegex(placeholder.key)}\\}\\}`, 'g'), match: `{{${placeholder.key}}}` },
            { regex: new RegExp(`\\[${escapeRegex(placeholder.key)}\\]`, 'g'), match: `[${placeholder.key}]` },
            { regex: new RegExp(`<${escapeRegex(placeholder.key)}>`, 'g'), match: `<${placeholder.key}>` },
          ];
          patterns.forEach(({ regex, match }) => {
            content = content.replace(regex, `[UNFILLED: ${match}]`);
          });
        }
      }
    });
    return content;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600 dark:text-gray-400">Loading document...</p>
        </div>
      </div>
    );
  }

  const filledCount = document?.placeholders.filter(p => p.value).length || 0;
  const totalCount = document?.placeholders.length || 0;

  return (
    <div className="h-screen bg-gray-50 dark:bg-gray-900 flex flex-col">
      {/* Header */}
      <div className="bg-blue-600 text-white px-6 py-4 flex items-center justify-between shadow-lg">
        <div className="flex items-center space-x-4">
          <button
            onClick={() => router.push('/')}
            className="hover:bg-blue-700 p-2 rounded transition-colors"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <div>
            <h1 className="text-xl font-semibold">Fill Document Placeholders</h1>
            <p className="text-sm text-blue-100">{document?.filename}</p>
          </div>
        </div>
        <div className="text-right">
          <div className="text-2xl font-bold">{filledCount} / {totalCount}</div>
          <div className="text-xs text-blue-100">completed</div>
        </div>
      </div>

      {/* Main Content - Split View */}
      <div className="flex-1 flex overflow-hidden">
        {/* Document Preview Panel */}
        <div className="flex-1 overflow-y-auto bg-white dark:bg-gray-800 p-8 border-r border-gray-200 dark:border-gray-700">
          <div className="max-w-4xl mx-auto">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Document Preview</h2>
              <div className="text-sm text-gray-600 dark:text-gray-400">
                Live preview with your inputs
              </div>
            </div>
            <div className="bg-gray-50 dark:bg-gray-900 p-8 rounded-lg border border-gray-200 dark:border-gray-700 shadow-inner">
              <div className="prose max-w-none dark:prose-invert whitespace-pre-wrap font-mono text-sm leading-relaxed">
                {getFilledContent()}
              </div>
            </div>
          </div>
        </div>

        {/* Chat Panel */}
        <div className="w-[480px] bg-gray-100 dark:bg-gray-900 flex flex-col">
          {/* Progress Bar */}
          <div className="px-6 py-3 bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-gray-600 dark:text-gray-400">Progress</span>
              <span className="text-xs font-semibold text-gray-900 dark:text-white">
                {Math.round((filledCount / totalCount) * 100)}%
              </span>
            </div>
            <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
              <div
                className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                style={{ width: `${(filledCount / totalCount) * 100}%` }}
              ></div>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {messages.map((message, index) => (
              <div
                key={index}
                className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-lg px-4 py-3 ${
                    message.role === 'user'
                      ? 'bg-blue-600 text-white'
                      : 'bg-white dark:bg-gray-800 text-gray-900 dark:text-white shadow-sm'
                  }`}
                >
                  <div
                    className="text-sm"
                    dangerouslySetInnerHTML={{
                      __html: message.content.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>').replace(/\n/g, '<br/>'),
                    }}
                  />
                </div>
              </div>
            ))}
            {processing && (
              <div className="flex justify-start">
                <div className="bg-white dark:bg-gray-800 rounded-lg px-4 py-3 shadow-sm">
                  <div className="flex space-x-2">
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input Area */}
          <div className="border-t dark:border-gray-700 p-4 bg-white dark:bg-gray-800">
            {currentPlaceholder ? (
              <form onSubmit={handleSubmit} className="space-y-3">
                <div className="flex space-x-2">
                  <input
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder={`Enter ${currentPlaceholder.displayName}...`}
                    className="flex-1 px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:text-white"
                    disabled={processing}
                    autoFocus
                  />
                  <button
                    type="submit"
                    disabled={!input.trim() || processing}
                    className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors font-medium"
                  >
                    Send
                  </button>
                </div>
                <button
                  type="button"
                  onClick={handleSkip}
                  className="text-sm text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
                >
                  Skip for now →
                </button>
              </form>
            ) : (
              <button
                onClick={goToPreview}
                className="w-full px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-semibold"
              >
                Preview & Download
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
