from datetime import UTC, datetime
from pathlib import Path
from uuid import uuid4

from fastapi import UploadFile

from app.core.config import settings
from app.db.local_store import LocalJsonStore
from app.models.document import (
    DocumentListResponse,
    DocumentSummary,
    DocumentSummaryResponse,
    DocumentUploadResponse,
)
from app.rag.chunker import DocumentChunker
from app.rag.embeddings import get_embedding_service
from app.rag.pdf_parser import PdfParser
from app.services.llm_service import LLMService
from app.services.workspace_service import WorkspaceService


class DocumentService:
    def __init__(self) -> None:
        self.upload_dir = settings.upload_dir
        self.document_store = LocalJsonStore(settings.storage_dir / "documents.json")
        self.chunk_store = LocalJsonStore(settings.storage_dir / "chunks.json")
        self.chunker = DocumentChunker()
        self.embedding_service = get_embedding_service()
        self.pdf_parser = PdfParser()
        self.llm_service = LLMService()

    async def save_upload(
        self,
        file: UploadFile,
        workspace_id: str,
        user_id: str,
    ) -> DocumentUploadResponse:
        WorkspaceService().require_workspace(workspace_id, user_id)
        self.upload_dir.mkdir(parents=True, exist_ok=True)

        document_id = str(uuid4())
        target = self.upload_dir / f"{document_id}-{file.filename}"

        contents = await file.read()
        if not file.filename.lower().endswith(".pdf"):
            raise ValueError("Only PDF uploads are supported right now.")

        target.write_bytes(contents)
        pages, ocr_used, extraction_method = self.pdf_parser.extract_pages(contents)
        chunks = self.chunker.split_pages(pages)
        embeddings = self.embedding_service.embed([chunk.content for chunk in chunks]) if chunks else []

        documents = self.document_store.read()
        document_record = {
            "document_id": document_id,
            "workspace_id": workspace_id,
            "filename": file.filename,
            "status": "ready",
            "page_count": len(pages),
            "chunk_count": len(chunks),
            "created_at": datetime.now(UTC).isoformat(),
            "summary": None,
            "summary_status": "not_generated",
            "ocr_used": ocr_used,
            "extraction_method": extraction_method,
        }
        documents.append(document_record)
        self.document_store.write(documents)

        stored_chunks = self.chunk_store.read()
        for chunk, embedding in zip(chunks, embeddings):
            stored_chunks.append(
                {
                    "chunk_id": f"{document_id}-{chunk.index}",
                    "workspace_id": workspace_id,
                    "document_id": document_id,
                    "filename": file.filename,
                    "page_number": chunk.page_number,
                    "content": chunk.content,
                    "embedding": embedding,
                }
            )
        self.chunk_store.write(stored_chunks)

        return DocumentUploadResponse(
            document_id=document_id,
            workspace_id=workspace_id,
            filename=file.filename,
            status="ready",
            page_count=len(pages),
            chunk_count=len(chunks),
            ocr_used=ocr_used,
            extraction_method=extraction_method,
        )

    async def list_documents(self, workspace_id: str, user_id: str) -> DocumentListResponse:
        WorkspaceService().require_workspace(workspace_id, user_id)
        documents = [
            DocumentSummary.model_validate(document)
            for document in self.document_store.read()
            if document.get("workspace_id") == workspace_id
        ]
        documents.sort(key=lambda item: item.created_at, reverse=True)
        return DocumentListResponse(documents=documents)

    async def generate_summary(
        self,
        document_id: str,
        workspace_id: str,
        user_id: str,
        force: bool = False,
    ) -> DocumentSummaryResponse:
        WorkspaceService().require_workspace(workspace_id, user_id)
        documents = self.document_store.read()
        document = next(
            (
                item
                for item in documents
                if item["document_id"] == document_id
                and item.get("workspace_id") == workspace_id
            ),
            None,
        )
        if document is None:
            raise ValueError("Document not found.")

        if document.get("summary") and not force:
            return DocumentSummaryResponse(
                document_id=document["document_id"],
                workspace_id=workspace_id,
                filename=document["filename"],
                summary=document["summary"],
                summary_status=document.get("summary_status", "ready"),
            )

        chunks = self.chunk_store.read()
        document_chunks = [
            chunk
            for chunk in chunks
            if chunk["document_id"] == document_id
            and chunk.get("workspace_id") == workspace_id
        ]
        if not document_chunks:
            raise ValueError("Document chunks are not available for summary generation.")

        excerpts = [chunk["content"] for chunk in document_chunks[:6]]
        document["summary_status"] = "generating"
        self.document_store.write(documents)

        summary = await self.llm_service.summarize_document(document["filename"], excerpts)
        document["summary"] = summary
        document["summary_status"] = "ready"
        self.document_store.write(documents)

        return DocumentSummaryResponse(
            document_id=document["document_id"],
            workspace_id=workspace_id,
            filename=document["filename"],
            summary=summary,
            summary_status="ready",
        )
