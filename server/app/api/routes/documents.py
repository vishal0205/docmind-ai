from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status

from app.api.deps import get_current_user
from app.models.auth import UserResponse
from app.models.document import (
    DocumentListResponse,
    DocumentSummaryResponse,
    DocumentUploadResponse,
)
from app.services.document_service import DocumentService

router = APIRouter()


@router.post("/upload", response_model=DocumentUploadResponse, status_code=status.HTTP_202_ACCEPTED)
async def upload_document(
    workspace_id: str = Query(...),
    file: UploadFile = File(...),
    current_user: UserResponse = Depends(get_current_user),
) -> DocumentUploadResponse:
    try:
        return await DocumentService().save_upload(
            file,
            workspace_id=workspace_id,
            user_id=current_user.user_id,
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@router.get("", response_model=DocumentListResponse)
async def list_documents(
    workspace_id: str = Query(...),
    current_user: UserResponse = Depends(get_current_user),
) -> DocumentListResponse:
    return await DocumentService().list_documents(workspace_id, current_user.user_id)


@router.post("/{document_id}/summary", response_model=DocumentSummaryResponse)
async def generate_document_summary(
    document_id: str,
    workspace_id: str = Query(...),
    force: bool = Query(default=False),
    current_user: UserResponse = Depends(get_current_user),
) -> DocumentSummaryResponse:
    try:
        return await DocumentService().generate_summary(
            document_id=document_id,
            workspace_id=workspace_id,
            user_id=current_user.user_id,
            force=force,
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
