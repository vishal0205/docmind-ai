# DocMind AI Architecture

## Core Flow

1. User uploads one or more PDFs from the Next.js client.
2. FastAPI stores the files and dispatches ingestion.
3. The ingestion pipeline extracts text, chunks it, and generates embeddings.
4. Chunks are indexed into Qdrant.
5. Chat queries retrieve relevant chunks and pass cited context to the LLM.
6. The API streams grounded responses back to the client.

## Recommended Rollout

### Phase 1

- Local upload pipeline
- SentenceTransformers embeddings
- Qdrant local or Docker
- Basic cited chat

### Phase 2

- Conversation memory
- Multi-document filters
- Summaries and explanation modes

### Phase 3

- OCR for scanned PDFs
- Hybrid retrieval and reranking
- Authentication and workspaces
- Team collaboration and mind maps

