# Document Editor

A web app that helps fill in placeholders in legal documents using an AI-powered conversational interface.

## How It Works

1. **Upload** - Upload a .docx document containing placeholders in formats like `{{name}}`, `[NAME]`, or `<NAME>`
2. **Chat** - The app detects all placeholders and guides you through filling them one by one with AI suggestions
3. **Preview & Download** - See your completed document with all values filled in and download the final .docx file

## Setup

1. Install dependencies:
```bash
npm install
```

2. (Optional) Add OpenAI API key for AI suggestions:
```bash
cp .env.local.example .env.local
# Edit .env.local and add your OpenAI API key
```

3. Run the development server:
```bash
npm run dev
```

4. Open [http://localhost:3000](http://localhost:3000)

## Tech Stack

- Next.js 16 (App Router)
- TypeScript
- Tailwind CSS
- OpenAI API (optional, for smart suggestions)
- Mammoth.js (for .docx parsing)

## Notes

- Documents are stored in memory (resets on server restart)
- Maximum file size: 10MB
- Supports .docx format only