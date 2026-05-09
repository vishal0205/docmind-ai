from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.api.deps import get_current_user
from app.models.auth import UserResponse
from app.models.chat import (
    ConversationBriefResponse,
    ConversationDetailResponse,
    ConversationExportResponse,
    ConversationListResponse,
)
from app.services.conversation_service import ConversationService

router = APIRouter()


@router.get("", response_model=ConversationListResponse)
async def list_conversations(
    workspace_id: str = Query(...),
    current_user: UserResponse = Depends(get_current_user),
) -> ConversationListResponse:
    return ConversationService().list_conversations(workspace_id, current_user.user_id)


@router.get("/{conversation_id}", response_model=ConversationDetailResponse)
async def get_conversation(
    conversation_id: str,
    workspace_id: str = Query(...),
    current_user: UserResponse = Depends(get_current_user),
) -> ConversationDetailResponse:
    try:
        return ConversationService().get_conversation_detail(
            workspace_id,
            current_user.user_id,
            conversation_id,
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc


@router.get("/{conversation_id}/export", response_model=ConversationExportResponse)
async def export_conversation(
    conversation_id: str,
    workspace_id: str = Query(...),
    format: str = Query(default="markdown"),
    current_user: UserResponse = Depends(get_current_user),
) -> ConversationExportResponse:
    try:
        return ConversationService().export_conversation(
            workspace_id,
            current_user.user_id,
            conversation_id,
            format,
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@router.get("/{conversation_id}/brief", response_model=ConversationBriefResponse)
async def generate_research_brief(
    conversation_id: str,
    workspace_id: str = Query(...),
    current_user: UserResponse = Depends(get_current_user),
) -> ConversationBriefResponse:
    try:
        return await ConversationService().generate_research_brief(
            workspace_id,
            current_user.user_id,
            conversation_id,
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
