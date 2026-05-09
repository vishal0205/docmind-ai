from pydantic import BaseModel, Field


class DocumentUploadResponse(BaseModel):
    document_id: str
    workspace_id: str
    filename: str
    status: str
    page_count: int
    chunk_count: int
    ocr_used: bool
    extraction_method: str


class DocumentSummary(BaseModel):
    document_id: str
    workspace_id: str
    filename: str
    status: str
    page_count: int
    chunk_count: int
    created_at: str
    summary: str | None = None
    summary_status: str = "not_generated"
    ocr_used: bool = False
    extraction_method: str = "text"


class DocumentListResponse(BaseModel):
    documents: list[DocumentSummary] = Field(default_factory=list)


class DocumentSummaryResponse(BaseModel):
    document_id: str
    workspace_id: str
    filename: str
    summary: str
    summary_status: str
