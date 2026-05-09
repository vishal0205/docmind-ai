from fastapi import APIRouter, Depends, HTTPException, status

from app.api.deps import get_current_user
from app.models.auth import UserResponse
from app.models.workspace import Workspace, WorkspaceCreateRequest, WorkspaceListResponse
from app.services.workspace_service import WorkspaceService

router = APIRouter()


@router.get("", response_model=WorkspaceListResponse)
async def list_workspaces(
    current_user: UserResponse = Depends(get_current_user),
) -> WorkspaceListResponse:
    return WorkspaceService().list_workspaces(current_user.user_id)


@router.post("", response_model=Workspace, status_code=status.HTTP_201_CREATED)
async def create_workspace(
    payload: WorkspaceCreateRequest,
    current_user: UserResponse = Depends(get_current_user),
) -> Workspace:
    try:
        return WorkspaceService().create_workspace(current_user.user_id, payload)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
