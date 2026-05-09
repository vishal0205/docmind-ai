from fastapi import APIRouter, Depends, HTTPException, status

from app.api.deps import get_current_user
from app.models.auth import AuthLoginRequest, AuthRegisterRequest, AuthResponse, UserResponse
from app.services.auth_service import AuthService
from app.services.workspace_service import WorkspaceService

router = APIRouter()


@router.post("/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
async def register(payload: AuthRegisterRequest) -> AuthResponse:
    try:
        response = AuthService().register(payload)
        WorkspaceService().ensure_user_default_workspace(response.user.user_id)
        return response
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@router.post("/login", response_model=AuthResponse)
async def login(payload: AuthLoginRequest) -> AuthResponse:
    try:
        response = AuthService().login(payload)
        WorkspaceService().ensure_user_default_workspace(response.user.user_id)
        return response
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=str(exc)) from exc


@router.get("/me", response_model=UserResponse)
async def me(current_user: UserResponse = Depends(get_current_user)) -> UserResponse:
    return current_user
