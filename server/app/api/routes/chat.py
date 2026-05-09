from fastapi import APIRouter, Depends

from app.api.deps import get_current_user
from app.models.auth import UserResponse
from app.models.chat import ChatRequest, ChatResponse
from app.services.chat_service import ChatService

router = APIRouter()


@router.post("", response_model=ChatResponse)
async def chat_with_documents(
    payload: ChatRequest,
    current_user: UserResponse = Depends(get_current_user),
) -> ChatResponse:
    return await ChatService().generate_answer(payload, current_user.user_id)
