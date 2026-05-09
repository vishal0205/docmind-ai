from app.models.chat import ChatRequest, ChatResponse
from app.rag.retriever import Retriever
from app.services.conversation_service import ConversationService
from app.services.llm_service import LLMService


class ChatService:
    async def generate_answer(self, payload: ChatRequest, user_id: str) -> ChatResponse:
        conversation_service = ConversationService()
        mode = payload.mode.lower()
        conversation_id = conversation_service.get_or_create_conversation_id(
            payload.workspace_id,
            user_id,
            payload.conversation_id
        )
        conversation_history = conversation_service.get_history(
            payload.workspace_id,
            user_id,
            conversation_id,
        )
        retriever = Retriever()
        if mode == "compare":
            citations = await retriever.search_grouped(
                payload.message,
                payload.workspace_id,
                payload.document_ids,
            )
        else:
            citations = await retriever.search(
                payload.message,
                payload.workspace_id,
                payload.document_ids,
            )
        if not citations:
            answer = (
                "I could not find matching document context yet. Upload a PDF first, "
                "or broaden your question so I have more text to search across."
            )
        elif mode == "compare" and len({citation.document_id for citation in citations}) < 2:
            answer = (
                "Comparison mode needs evidence from at least two different documents. "
                "Select two papers or upload another PDF, then ask the comparison again."
            )
        else:
            try:
                answer = await LLMService().answer_with_citations(
                    payload.message,
                    citations,
                    conversation_history,
                    mode,
                )
            except Exception as exc:
                answer_lines = [
                    "I found relevant passages, but the Ollama generation step failed.",
                    f"Reason: {exc}",
                    "",
                    "Retrieved context:",
                ]
                for index, citation in enumerate(citations, start=1):
                    source = citation.filename or citation.document_id
                    page = (
                        f"page {citation.page_number}"
                        if citation.page_number is not None
                        else "unknown page"
                    )
                    answer_lines.append(
                        f"{index}. {citation.snippet[:320].strip()} ({source}, {page})"
                    )
                answer = "\n".join(answer_lines)

        conversation_service.append_turn(
            payload.workspace_id,
            user_id,
            conversation_id,
            payload.message,
            answer,
        )

        return ChatResponse(
            answer=answer,
            citations=citations,
            workspace_id=payload.workspace_id,
            conversation_id=conversation_id,
            matched_chunks=len(citations),
            mode=mode,
            retrieval_strategy="hybrid-reranked",
        )
