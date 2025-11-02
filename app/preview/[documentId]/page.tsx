'use client';

import { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { ParsedDocument, Placeholder } from '@/types/document';

export default function PreviewPage() {
  const params = useParams();
  const router = useRouter();
  const documentId = params.documentId as string;

  const [doc, setDoc] = useState<ParsedDocument | null>(null);
  const [filledContent, setFilledContent] = useState('');
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    fetchDocument();
  }, [documentId]);

  const fetchDocument = async () => {
    try {
      const response = await fetch(`/api/document/${documentId}`);
      if (!response.ok) {
        throw new Error('Document not found');
      }
      const data: ParsedDocument = await response.json();
      setDoc(data);

      // Fill placeholders in content
      let content = data.content;
      data.placeholders.forEach((placeholder: Placeholder) => {
        if (placeholder.value) {
          // If key already includes brackets/braces (like "[_____________]"), use it directly
          if (placeholder.key.startsWith('[') || placeholder.key.startsWith('{') || placeholder.key.startsWith('<')) {
            const escapedKey = placeholder.key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const pattern = new RegExp(escapedKey, 'g');
            content = content.replace(pattern, placeholder.value);
          } else {
            const escapeRegex = (str: string) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const patterns = [
              new RegExp(`\\{\\{${escapeRegex(placeholder.key)}\\}\\}`, 'g'),
              new RegExp(`\\[${escapeRegex(placeholder.key)}\\]`, 'g'),
              new RegExp(`<${escapeRegex(placeholder.key)}>`, 'g'),
            ];
            patterns.forEach(pattern => {
              content = content.replace(pattern, placeholder.value);
            });
          }
        }
      });

      setFilledContent(content);
      setLoading(false);
    } catch (error) {
      console.error('Error fetching document:', error);
      router.push('/');
    }
  };

  const handleDownload = async () => {
    setDownloading(true);
    try {
      const response = await fetch(`/api/generate/${documentId}`, {
        method: 'POST',
      });

      if (!response.ok) {
        throw new Error('Failed to generate document');
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `filled-${doc?.filename || 'document.docx'}`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (error) {
      console.error('Error downloading document:', error);
      alert('Failed to download document. Please try again.');
    } finally {
      setDownloading(false);
    }
  };

  const handleEditPlaceholder = (placeholder: Placeholder) => {
    router.push(`/chat/${documentId}`);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600 dark:text-gray-400">Loading preview...</p>
        </div>
      </div>
    );
  }

  const filledCount = doc?.placeholders.filter(p => p.value).length || 0;
  const totalCount = doc?.placeholders.length || 0;
  const unfilledPlaceholders = doc?.placeholders.filter(p => !p.value) || [];

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="mb-6">
          <button
            onClick={() => router.push(`/chat/${documentId}`)}
            className="text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300 flex items-center space-x-2"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            <span>Back to Chat</span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Preview Panel */}
          <div className="lg:col-span-2">
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-8">
              <div className="mb-6 flex items-center justify-between">
                <div>
                  <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
                    Document Preview
                  </h1>
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    {doc?.filename}
                  </p>
                </div>
                <button
                  onClick={handleDownload}
                  disabled={downloading}
                  className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors flex items-center space-x-2"
                >
                  {downloading ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                      <span>Generating...</span>
                    </>
                  ) : (
                    <>
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                      </svg>
                      <span>Download .docx</span>
                    </>
                  )}
                </button>
              </div>

              <div className="prose max-w-none dark:prose-invert">
                <div className="bg-gray-50 dark:bg-gray-900 p-6 rounded-lg border border-gray-200 dark:border-gray-700 whitespace-pre-wrap font-mono text-sm">
                  {filledContent}
                </div>
              </div>
            </div>
          </div>

          {/* Info Panel */}
          <div className="space-y-6">
            {/* Progress Card */}
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
                Progress
              </h2>
              <div className="mb-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm text-gray-600 dark:text-gray-400">Placeholders Filled</span>
                  <span className="text-sm font-semibold text-gray-900 dark:text-white">
                    {filledCount} / {totalCount}
                  </span>
                </div>
                <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                  <div
                    className="bg-blue-600 h-2 rounded-full transition-all"
                    style={{ width: `${(filledCount / totalCount) * 100}%` }}
                  ></div>
                </div>
              </div>
              {filledCount === totalCount && (
                <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg p-3">
                  <p className="text-sm text-green-800 dark:text-green-200 font-medium">
                    All placeholders filled!
                  </p>
                </div>
              )}
            </div>

            {/* Filled Placeholders */}
            {doc && doc.placeholders.filter(p => p.value).length > 0 && (
              <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6">
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
                  Filled Values
                </h2>
                <div className="space-y-3">
                  {doc.placeholders
                    .filter(p => p.value)
                    .map((placeholder) => (
                      <div key={placeholder.id} className="border-b border-gray-200 dark:border-gray-700 pb-3 last:border-0">
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <p className="text-sm font-medium text-gray-700 dark:text-gray-300">
                              {placeholder.displayName}
                            </p>
                            <p className="text-sm text-gray-900 dark:text-white mt-1">
                              {placeholder.value}
                            </p>
                          </div>
                          <button
                            onClick={() => handleEditPlaceholder(placeholder)}
                            className="text-xs text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300"
                          >
                            Edit
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            )}

            {/* Unfilled Placeholders */}
            {unfilledPlaceholders.length > 0 && (
              <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6">
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
                  Unfilled Placeholders
                </h2>
                <div className="space-y-2">
                  {unfilledPlaceholders.map((placeholder) => (
                    <div key={placeholder.id} className="flex items-center justify-between p-2 bg-yellow-50 dark:bg-yellow-900/20 rounded">
                      <span className="text-sm text-gray-700 dark:text-gray-300">
                        {placeholder.displayName}
                      </span>
                      <span className="text-xs text-yellow-600 dark:text-yellow-400">Empty</span>
                    </div>
                  ))}
                </div>
                <button
                  onClick={() => router.push(`/chat/${documentId}`)}
                  className="mt-4 w-full px-4 py-2 bg-yellow-600 text-white rounded-lg hover:bg-yellow-700 transition-colors text-sm"
                >
                  Fill Missing Values
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
