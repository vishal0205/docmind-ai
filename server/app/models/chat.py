from pydantic import BaseModel, Field


class Citation(BaseModel):
    document_id: str
    filename: str | None = None
    page_number: int | None = None
    snippet: str
    semantic_score: float | None = None
    lexical_score: float | None = None
    final_score: float | None = None


class ChatRequest(BaseModel):
    message: str = Field(min_length=1)
    workspace_id: str = Field(min_length=1)
    document_ids: list[str] = Field(default_factory=list)
    conversation_id: str | None = None
    mode: str = "standard"


class ChatResponse(BaseModel):
    answer: str
    citations: list[Citation] = Field(default_factory=list)
    workspace_id: str
    conversation_id: str | None = None
    matched_chunks: int = 0
    mode: str = "standard"
    retrieval_strategy: str = "semantic"


class ConversationTurnResponse(BaseModel):
    question: str
    answer: str
    created_at: str


class ConversationSummaryResponse(BaseModel):
    conversation_id: str
    workspace_id: str
    title: str
    updated_at: str
    turn_count: int


class ConversationListResponse(BaseModel):
    conversations: list[ConversationSummaryResponse] = Field(default_factory=list)


class ConversationDetailResponse(BaseModel):
    conversation_id: str
    workspace_id: str
    title: str
    created_at: str
    updated_at: str
    turns: list[ConversationTurnResponse] = Field(default_factory=list)


class ConversationExportResponse(BaseModel):
    conversation_id: str
    workspace_id: str
    title: str
    format: str
    filename: str
    content: str


class ConversationBriefResponse(BaseModel):
    conversation_id: str
    workspace_id: str
    title: str
    filename: str
    content: str
