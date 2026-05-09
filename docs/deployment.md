# Deployment Guide

## Production Services

- Frontend: Next.js app
- Backend: FastAPI API
- Vector store: Qdrant Cloud or self-hosted Qdrant
- LLM: Hosted Ollama or another inference endpoint

## Environment Variables

### Frontend

Set:

```bash
NEXT_PUBLIC_API_BASE_URL=https://your-api-domain.com/api/v1
```

### Backend

Start from `server/.env.example` and set at minimum:

```bash
APP_ENV=production
CORS_ORIGINS=https://your-frontend-domain.com
AUTH_SECRET_KEY=replace-with-a-long-random-secret
OLLAMA_BASE_URL=https://your-ollama-host.example.com
OLLAMA_MODEL=llama3.1:8b
QDRANT_URL=https://your-qdrant-cluster.example.com
QDRANT_API_KEY=your-qdrant-key
```

## Docker Compose

Local production-style run:

```bash
cd docker
docker compose up --build
```

This starts:

- `client` on port `3000`
- `server` on port `8000`
- `qdrant` on port `6333`

## Hosted Deployment Notes

- Use managed persistent storage or a mounted volume for `server/storage`
- Replace local Ollama with a hosted Ollama endpoint or another remote inference service
- Set a real `AUTH_SECRET_KEY`
- Restrict `CORS_ORIGINS` to the deployed frontend domain
- Use HTTPS for frontend, backend, Ollama, and Qdrant endpoints

## Recommended Rollout

1. Deploy Qdrant first.
2. Deploy the FastAPI backend with production env vars.
3. Deploy the Next.js frontend with the backend base URL.
4. Point the backend at your hosted Ollama endpoint.
5. Smoke-test sign-in, upload, chat, summaries, saved history, export, and research briefs.
