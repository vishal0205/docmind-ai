from datetime import UTC, datetime
from uuid import uuid4

from app.core.config import settings
from app.db.local_store import LocalJsonStore
from app.models.workspace import Workspace, WorkspaceCreateRequest, WorkspaceListResponse


DEFAULT_WORKSPACE_NAME = "Personal Workspace"


class WorkspaceService:
    def __init__(self) -> None:
        self.store = LocalJsonStore(settings.storage_dir / "workspaces.json")

    def ensure_user_default_workspace(self, user_id: str) -> Workspace:
        workspaces = self.store.read()
        default = next(
            (
                item
                for item in workspaces
                if item.get("owner_user_id") == user_id and item.get("name") == DEFAULT_WORKSPACE_NAME
            ),
            None,
        )
        if default:
            return Workspace.model_validate(default)

        now = datetime.now(UTC).isoformat()
        default_workspace = {
            "workspace_id": str(uuid4()),
            "owner_user_id": user_id,
            "name": DEFAULT_WORKSPACE_NAME,
            "created_at": now,
            "updated_at": now,
        }
        workspaces.append(default_workspace)
        self.store.write(workspaces)
        return Workspace.model_validate(default_workspace)

    def list_workspaces(self, user_id: str) -> WorkspaceListResponse:
        self.ensure_user_default_workspace(user_id)
        workspaces = [
            Workspace.model_validate(item)
            for item in self.store.read()
            if item.get("owner_user_id") == user_id
        ]
        workspaces.sort(key=lambda item: item.updated_at, reverse=True)
        return WorkspaceListResponse(workspaces=workspaces)

    def create_workspace(self, user_id: str, payload: WorkspaceCreateRequest) -> Workspace:
        self.ensure_user_default_workspace(user_id)
        workspaces = self.store.read()
        now = datetime.now(UTC).isoformat()
        workspace = {
            "workspace_id": str(uuid4()),
            "owner_user_id": user_id,
            "name": payload.name.strip(),
            "created_at": now,
            "updated_at": now,
        }
        workspaces.append(workspace)
        self.store.write(workspaces)
        return Workspace.model_validate(workspace)

    def require_workspace(self, workspace_id: str, user_id: str) -> Workspace:
        self.ensure_user_default_workspace(user_id)
        workspace = next(
            (
                item
                for item in self.store.read()
                if item["workspace_id"] == workspace_id and item.get("owner_user_id") == user_id
            ),
            None,
        )
        if workspace is None:
            raise ValueError("Workspace not found.")
        return Workspace.model_validate(workspace)
