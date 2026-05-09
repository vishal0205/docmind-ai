# DocMind AI

DocMind AI is an AI-powered research workspace for reading, comparing, and understanding academic papers. Users can upload PDFs, ask grounded questions, compare multiple papers, generate summaries, create beginner-friendly explanations, save conversations, and export research briefs.

## Why This Project Matters

Most student RAG projects stop at basic PDF chat. DocMind AI goes further with a product-style workflow that includes:

- private workspaces
- saved conversations
- OCR support for scanned PDFs
- multi-document comparison
- hybrid retrieval and reranking
- exportable summaries and research briefs

That makes it a stronger portfolio project for AI engineering, backend architecture, and full-stack product development.

## Core Features

- PDF upload and document ingestion
- OCR fallback for scanned PDFs
- chunking and local embeddings
- hybrid retrieval with semantic and lexical scoring
- cited answers grounded in retrieved chunks
- conversation memory for follow-up questions
- compare papers mode
- beginner explanation mode
- document summaries
- saved conversation history
- Markdown and TXT export
- AI-generated research briefs
- user authentication and private workspaces

## Tech Stack

### Frontend

- Next.js 15
- TypeScript
- Tailwind CSS
- TanStack Query

### Backend

- FastAPI
- Pydantic Settings

### AI / Retrieval

- SentenceTransformers for embeddings
- Ollama for local LLM inference
- Qdrant recommended for production vector search

## Architecture

```text
Frontend (Next.js)
    ->
FastAPI Backend
    ->
Document Processing
    ->
Chunking + Embeddings
    ->
Retriever / Reranker
    ->
Ollama / LLM
    ->
Cited Answer + Memory + Export
```

## Project Structure

```text
docmind-ai/
├── client/     # Next.js frontend
├── server/     # FastAPI backend
├── docker/     # local compose setup
├── docs/       # architecture and deployment notes
└── README.md
```

## Local Setup

### 1. Clone the project

```bash
git clone https://github.com/YOUR_USERNAME/docmind-ai.git
cd docmind-ai
```

### 2. Start the frontend

```bash
cd client
npm install
npm run dev
```

### 3. Start the backend

```bash
cd server
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

Frontend runs on `http://localhost:3000` and the backend runs on `http://localhost:8000`.

## Environment Setup

### Frontend

Create `client/.env` from `client/.env.example`.

Typical value:

```bash
NEXT_PUBLIC_API_BASE_URL=http://127.0.0.1:8000/api/v1
```

### Backend

Create `server/.env` from `server/.env.example`.

Typical local values:

```bash
APP_ENV=development
AUTH_SECRET_KEY=replace-this-with-a-strong-secret
LLM_PROVIDER=ollama
OLLAMA_BASE_URL=http://127.0.0.1:11434
OLLAMA_MODEL=gemma:2b
QDRANT_URL=http://127.0.0.1:6333
```

## Ollama Setup

DocMind AI is designed to work well with local Ollama during development.

1. Install and open the Ollama desktop app.
2. Pull a model, for example:

```bash
ollama pull gemma:2b
```

3. Keep Ollama running while using the app.

## OCR Support

Scanned PDFs are supported through OCR fallback. Make sure backend dependencies are installed:

```bash
cd server
pip install -r requirements.txt
```

## Deployment

The repo already includes:

- `client/Dockerfile`
- `server/Dockerfile`
- `docker/docker-compose.yml`
- `docs/deployment.md`

Recommended free-ish deployment path for a demo build:

- frontend on Vercel
- backend on Render
- vector database on Qdrant Cloud
- Ollama local during development, hosted inference later

## Current Status

This project already supports the full MVP-to-advanced workflow locally:

- upload documents
- chat with citations
- compare multiple papers
- generate summaries
- use memory-aware follow-up chat
- save and reopen conversations
- export results

## Roadmap

- cloud-hosted inference option
- richer report templates
- team collaboration
- mind maps and visual research workflows

## License

This project is currently for personal and portfolio use unless you add a license file.
