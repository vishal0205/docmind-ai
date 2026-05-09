import httpx

from app.core.config import settings
from app.models.chat import Citation


class LLMService:
    async def answer_with_citations(
        self,
        question: str,
        citations: list[Citation],
        conversation_history: list[dict[str, str]] | None = None,
        mode: str = "standard",
    ) -> str:
        if settings.llm_provider.lower() != "ollama":
            raise ValueError(f"Unsupported LLM provider: {settings.llm_provider}")

        prompt = self._build_prompt(question, citations, conversation_history or [], mode)
        return await self._call_ollama(prompt)

    async def summarize_document(self, filename: str, excerpts: list[str]) -> str:
        prompt = self._build_summary_prompt(filename, excerpts)
        return await self._call_ollama(prompt)

    async def generate_research_brief(
        self,
        title: str,
        turns: list[dict[str, str]],
    ) -> str:
        prompt = self._build_research_brief_prompt(title, turns)
        return await self._call_ollama(prompt)

    def _build_prompt(
        self,
        question: str,
        citations: list[Citation],
        conversation_history: list[dict[str, str]],
        mode: str,
    ) -> str:
        context_blocks: list[str] = []
        for index, citation in enumerate(citations, start=1):
            source = citation.filename or citation.document_id
            page = citation.page_number if citation.page_number is not None else "unknown"
            context_blocks.append(
                "\n".join(
                    [
                        f"Source {index}:",
                        f"Document: {source}",
                        f"Page: {page}",
                        f"Excerpt: {citation.snippet}",
                    ]
                )
            )

        joined_context = "\n\n".join(context_blocks)
        history_lines: list[str] = []
        for index, turn in enumerate(conversation_history, start=1):
            history_lines.append(
                "\n".join(
                    [
                        f"Turn {index} Question: {turn['question']}",
                        f"Turn {index} Answer: {turn['answer']}",
                    ]
                )
            )

        joined_history = "\n\n".join(history_lines) if history_lines else "No prior conversation."
        mode_instructions = {
            "standard": "Answer the user's question directly and synthesize the most relevant evidence.",
            "compare": (
                "Compare the documents explicitly. Organize the answer by similarities, differences, "
                "and notable tradeoffs across the documents instead of summarizing only one."
            ),
            "beginner": (
                "Explain the answer in simpler language suitable for a beginner while staying faithful "
                "to the retrieved evidence."
            ),
        }

        return "\n\n".join(
            [
                "You are DocMind AI, a research assistant answering only from retrieved document context.",
                "Use the prior conversation only to understand follow-up references like 'this paper', 'that method', or 'previous result'.",
                mode_instructions.get(mode, mode_instructions["standard"]),
                "Write a clear answer to the user's question using the provided excerpts.",
                "If the excerpts are insufficient, say so briefly instead of inventing details.",
                "After the answer, add a short section titled Sources and cite the supporting documents and page numbers.",
                f"Conversation history:\n{joined_history}",
                f"Question: {question}",
                f"Context:\n{joined_context}",
            ]
        )

    def _build_summary_prompt(self, filename: str, excerpts: list[str]) -> str:
        excerpt_text = "\n\n".join(
            f"Excerpt {index}:\n{excerpt}"
            for index, excerpt in enumerate(excerpts, start=1)
        )
        return "\n\n".join(
            [
                "You are DocMind AI, a research assistant summarizing a paper from extracted PDF text.",
                "Write a concise but useful summary using only the provided excerpts.",
                "Structure the response in short sections with these headings:",
                "Overview",
                "Key Ideas",
                "Why It Matters",
                "If the text is incomplete, say that briefly without inventing details.",
                f"Filename: {filename}",
                f"Context:\n{excerpt_text}",
            ]
        )

    def _build_research_brief_prompt(
        self,
        title: str,
        turns: list[dict[str, str]],
    ) -> str:
        transcript = "\n\n".join(
            "\n".join(
                [
                    f"Question: {turn['question']}",
                    f"Answer: {turn['answer']}",
                ]
            )
            for turn in turns
        )
        return "\n\n".join(
            [
                "You are DocMind AI, preparing a concise research brief from a saved conversation.",
                "Use only the conversation content provided.",
                "Write in Markdown with these headings exactly:",
                "## Overview",
                "## Key Findings",
                "## Important Questions",
                "## Recommended Next Actions",
                "Keep it useful, concrete, and skimmable.",
                f"Conversation title: {title}",
                f"Transcript:\n{transcript}",
            ]
        )

    async def _call_ollama(self, prompt: str) -> str:
        async with httpx.AsyncClient(timeout=settings.ollama_request_timeout_seconds) as client:
            response = await client.post(
                f"{settings.ollama_base_url}/api/generate",
                json={
                    "model": settings.ollama_model,
                    "prompt": prompt,
                    "stream": False,
                },
            )
            response.raise_for_status()

        data = response.json()
        answer = data.get("response", "").strip()
        if not answer:
            raise ValueError("Ollama returned an empty response.")
        return answer
