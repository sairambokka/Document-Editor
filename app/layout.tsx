import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Document Editor - Smart Legal Document Filling',
  description: 'Upload legal documents and fill placeholders with AI assistance',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
