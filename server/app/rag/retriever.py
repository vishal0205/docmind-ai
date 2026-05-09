from math import sqrt
import re

from app.core.config import settings
from app.db.local_store import LocalJsonStore
from app.models.chat import Citation
from app.rag.embeddings import get_embedding_service


class Retriever:
    def __init__(self) -> None:
        self.chunk_store = LocalJsonStore(settings.storage_dir / "chunks.json")
        self.embedding_service = get_embedding_service()

    async def search(
        self,
        query: str,
        workspace_id: str,
        document_ids: list[str],
        limit: int = 4,
    ) -> list[Citation]:
        chunks = self.chunk_store.read()
        chunks = [chunk for chunk in chunks if chunk.get("workspace_id") == workspace_id]
        if document_ids:
            chunks = [chunk for chunk in chunks if chunk["document_id"] in document_ids]

        if not chunks:
            return []

        query_vector = self.embedding_service.embed([query])[0]
        return self._rank_chunks(query, query_vector, chunks, limit=limit)

    async def search_grouped(
        self,
        query: str,
        workspace_id: str,
        document_ids: list[str],
        per_document_limit: int = 2,
        max_documents: int = 4,
    ) -> list[Citation]:
        chunks = self.chunk_store.read()
        chunks = [chunk for chunk in chunks if chunk.get("workspace_id") == workspace_id]
        if document_ids:
            chunks = [chunk for chunk in chunks if chunk["document_id"] in document_ids]

        if not chunks:
            return []

        query_vector = self.embedding_service.embed([query])[0]
        grouped: dict[str, list[dict]] = {}
        for chunk in chunks:
            grouped.setdefault(chunk["document_id"], []).append(chunk)

        ranked_citations: list[Citation] = []
        document_items = list(grouped.items())[:max_documents] if document_ids else list(grouped.items())
        for _, document_chunks in document_items:
            ranked_citations.extend(
                self._rank_chunks(
                    query,
                    query_vector,
                    document_chunks,
                    limit=per_document_limit,
                )
            )

        return sorted(
            ranked_citations,
            key=lambda citation: citation.final_score or 0.0,
            reverse=True,
        )

    def _rank_chunks(
        self,
        query: str,
        query_vector: list[float],
        chunks: list[dict],
        limit: int,
    ) -> list[Citation]:
        query_terms = self._tokenize(query)
        scored_chunks: list[tuple[dict, float, float, float]] = []

        for chunk in chunks:
            semantic_score = self._cosine_similarity(query_vector, chunk["embedding"])
            lexical_score = self._lexical_score(query_terms, chunk["content"])
            final_score = (semantic_score * 0.72) + (lexical_score * 0.28)
            scored_chunks.append((chunk, semantic_score, lexical_score, final_score))

        reranked = sorted(
            scored_chunks,
            key=lambda item: (item[3], item[1], item[2]),
            reverse=True,
        )[:limit]

        return [
            Citation(
                document_id=chunk["document_id"],
                filename=chunk["filename"],
                page_number=chunk["page_number"],
                snippet=chunk["content"],
                semantic_score=round(semantic_score, 4),
                lexical_score=round(lexical_score, 4),
                final_score=round(final_score, 4),
            )
            for chunk, semantic_score, lexical_score, final_score in reranked
        ]

    def _cosine_similarity(self, left: list[float], right: list[float]) -> float:
        numerator = sum(a * b for a, b in zip(left, right))
        left_norm = sqrt(sum(value * value for value in left))
        right_norm = sqrt(sum(value * value for value in right))
        if left_norm == 0 or right_norm == 0:
            return 0.0
        return numerator / (left_norm * right_norm)

    def _tokenize(self, text: str) -> list[str]:
        return re.findall(r"[a-z0-9]+", text.lower())

    def _lexical_score(self, query_terms: list[str], content: str) -> float:
        if not query_terms:
            return 0.0

        content_terms = self._tokenize(content)
        if not content_terms:
            return 0.0

        content_counts: dict[str, int] = {}
        for term in content_terms:
            content_counts[term] = content_counts.get(term, 0) + 1

        matched = 0.0
        for term in query_terms:
            if term in content_counts:
                matched += min(1.0, 0.35 + (0.2 * content_counts[term]))

        coverage = matched / len(query_terms)
        phrase_bonus = 0.15 if " ".join(query_terms) in " ".join(content_terms) else 0.0
        return min(1.0, coverage + phrase_bonus)
