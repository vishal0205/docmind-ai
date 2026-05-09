from pydantic import BaseModel, Field


class Workspace(BaseModel):
    workspace_id: str
    name: str
    created_at: str
    updated_at: str


class WorkspaceListResponse(BaseModel):
    workspaces: list[Workspace] = Field(default_factory=list)


class WorkspaceCreateRequest(BaseModel):
    name: str = Field(min_length=1, max_length=80)
