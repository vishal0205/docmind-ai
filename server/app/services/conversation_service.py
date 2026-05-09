from datetime import UTC, datetime
from uuid import uuid4

from app.core.config import settings
from app.db.local_store import LocalJsonStore
from app.models.chat import (
    ConversationBriefResponse,
    ConversationDetailResponse,
    ConversationExportResponse,
    ConversationListResponse,
    ConversationSummaryResponse,
    ConversationTurnResponse,
)
from app.services.llm_service import LLMService
from app.services.workspace_service import WorkspaceService


class ConversationService:
    def __init__(self) -> None:
        self.store = LocalJsonStore(settings.storage_dir / "conversations.json")
        self.llm_service = LLMService()

    def get_or_create_conversation_id(
        self,
        workspace_id: str,
        user_id: str,
        conversation_id: str | None,
    ) -> str:
        WorkspaceService().require_workspace(workspace_id, user_id)
        return conversation_id or str(uuid4())

    def get_history(
        self,
        workspace_id: str,
        user_id: str,
        conversation_id: str,
        limit: int = 6,
    ) -> list[dict[str, str]]:
        WorkspaceService().require_workspace(workspace_id, user_id)
        conversations = self.store.read()
        for conversation in conversations:
            if (
                conversation["conversation_id"] == conversation_id
                and conversation.get("workspace_id") == workspace_id
            ):
                turns = conversation.get("turns", [])
                return turns[-limit:]
        return []

    def append_turn(
        self,
        workspace_id: str,
        user_id: str,
        conversation_id: str,
        question: str,
        answer: str,
    ) -> None:
        WorkspaceService().require_workspace(workspace_id, user_id)
        conversations = self.store.read()
        timestamp = datetime.now(UTC).isoformat()

        for conversation in conversations:
            if (
                conversation["conversation_id"] == conversation_id
                and conversation.get("workspace_id") == workspace_id
            ):
                conversation.setdefault("turns", []).append(
                    {
                        "question": question,
                        "answer": answer,
                        "created_at": timestamp,
                    }
                )
                conversation["updated_at"] = timestamp
                self.store.write(conversations)
                return

        conversations.append(
            {
                "workspace_id": workspace_id,
                "conversation_id": conversation_id,
                "created_at": timestamp,
                "updated_at": timestamp,
                "turns": [
                    {
                        "question": question,
                        "answer": answer,
                        "created_at": timestamp,
                    }
                ],
            }
        )
        self.store.write(conversations)

    def list_conversations(
        self,
        workspace_id: str,
        user_id: str,
    ) -> ConversationListResponse:
        WorkspaceService().require_workspace(workspace_id, user_id)
        conversations = [
            ConversationSummaryResponse(
                conversation_id=conversation["conversation_id"],
                workspace_id=conversation["workspace_id"],
                title=self._build_title(conversation.get("turns", [])),
                updated_at=conversation["updated_at"],
                turn_count=len(conversation.get("turns", [])),
            )
            for conversation in self.store.read()
            if conversation.get("workspace_id") == workspace_id
        ]
        conversations.sort(key=lambda item: item.updated_at, reverse=True)
        return ConversationListResponse(conversations=conversations)

    def get_conversation_detail(
        self,
        workspace_id: str,
        user_id: str,
        conversation_id: str,
    ) -> ConversationDetailResponse:
        WorkspaceService().require_workspace(workspace_id, user_id)
        conversation = next(
            (
                item
                for item in self.store.read()
                if item.get("workspace_id") == workspace_id
                and item["conversation_id"] == conversation_id
            ),
            None,
        )
        if conversation is None:
            raise ValueError("Conversation not found.")

        turns = [
            ConversationTurnResponse(
                question=turn["question"],
                answer=turn["answer"],
                created_at=turn["created_at"],
            )
            for turn in reversed(conversation.get("turns", []))
        ]
        return ConversationDetailResponse(
            conversation_id=conversation["conversation_id"],
            workspace_id=conversation["workspace_id"],
            title=self._build_title(conversation.get("turns", [])),
            created_at=conversation["created_at"],
            updated_at=conversation["updated_at"],
            turns=turns,
        )

    def export_conversation(
        self,
        workspace_id: str,
        user_id: str,
        conversation_id: str,
        export_format: str,
    ) -> ConversationExportResponse:
        detail = self.get_conversation_detail(workspace_id, user_id, conversation_id)
        normalized_format = export_format.lower()
        if normalized_format not in {"markdown", "txt"}:
            raise ValueError("Unsupported export format. Use 'markdown' or 'txt'.")

        if normalized_format == "markdown":
            content = self._build_markdown_report(detail)
            extension = "md"
        else:
            content = self._build_text_report(detail)
            extension = "txt"

        safe_title = self._slugify(detail.title)
        return ConversationExportResponse(
            conversation_id=detail.conversation_id,
            workspace_id=detail.workspace_id,
            title=detail.title,
            format=normalized_format,
            filename=f"{safe_title or 'conversation-report'}.{extension}",
            content=content,
        )

    async def generate_research_brief(
        self,
        workspace_id: str,
        user_id: str,
        conversation_id: str,
    ) -> ConversationBriefResponse:
        detail = self.get_conversation_detail(workspace_id, user_id, conversation_id)
        ordered_turns = [
            {"question": turn.question, "answer": turn.answer}
            for turn in reversed(detail.turns)
        ]
        content = await self.llm_service.generate_research_brief(detail.title, ordered_turns)
        safe_title = self._slugify(detail.title)
        return ConversationBriefResponse(
            conversation_id=detail.conversation_id,
            workspace_id=detail.workspace_id,
            title=detail.title,
            filename=f"{safe_title or 'research-brief'}-brief.md",
            content=content,
        )

    def _build_title(self, turns: list[dict[str, str]]) -> str:
        if not turns:
            return "Untitled conversation"
        first_question = turns[0].get("question", "").strip()
        if not first_question:
            return "Untitled conversation"
        return first_question[:60]

    def _build_markdown_report(self, detail: ConversationDetailResponse) -> str:
        lines = [
            f"# {detail.title}",
            "",
            f"- Conversation ID: `{detail.conversation_id}`",
            f"- Workspace ID: `{detail.workspace_id}`",
            f"- Created: {detail.created_at}",
            f"- Updated: {detail.updated_at}",
            "",
            "## Transcript",
            "",
        ]

        ordered_turns = list(reversed(detail.turns))
        for index, turn in enumerate(ordered_turns, start=1):
            lines.extend(
                [
                    f"### Turn {index}",
                    "",
                    f"**Question**",
                    "",
                    turn.question,
                    "",
                    f"**Answer**",
                    "",
                    turn.answer,
                    "",
                ]
            )

        return "\n".join(lines).strip() + "\n"

    def _build_text_report(self, detail: ConversationDetailResponse) -> str:
        lines = [
            detail.title,
            "=" * len(detail.title),
            "",
            f"Conversation ID: {detail.conversation_id}",
            f"Workspace ID: {detail.workspace_id}",
            f"Created: {detail.created_at}",
            f"Updated: {detail.updated_at}",
            "",
            "Transcript",
            "----------",
            "",
        ]

        ordered_turns = list(reversed(detail.turns))
        for index, turn in enumerate(ordered_turns, start=1):
            lines.extend(
                [
                    f"Turn {index}",
                    f"Question: {turn.question}",
                    "",
                    f"Answer: {turn.answer}",
                    "",
                    "-" * 40,
                    "",
                ]
            )

        return "\n".join(lines).strip() + "\n"

    def _slugify(self, value: str) -> str:
        sanitized = "".join(char.lower() if char.isalnum() else "-" for char in value)
        while "--" in sanitized:
            sanitized = sanitized.replace("--", "-")
        return sanitized.strip("-")
