from __future__ import annotations

import uuid
from typing import Any

from litestar.connection import Request
from litestar.exceptions import HTTPException

from lib.tables import Workspace
from repositories import user_repo, workspace_member_repo, workspace_repo


async def provide_workspace(request: Request[Any, Any, Any]) -> Workspace:
    workspace_header = request.headers.get("x-workspace-id")
    if not workspace_header:
        raise HTTPException(
            status_code=400,
            detail="Missing required header 'X-Workspace-Id'",
        )

    workspace_header = workspace_header.strip()

    workspace: Workspace | None = None
    # Support lookup either by UUID or integer ID
    try:
        val_uuid = uuid.UUID(workspace_header)
        workspace = await workspace_repo.find_by_uuid(str(val_uuid))
    except ValueError:
        if workspace_header.isdigit():
            workspace = await workspace_repo.find_by_id(int(workspace_header))

    if not workspace:
        raise HTTPException(status_code=404, detail="Workspace not found")

    email = getattr(getattr(request, "user", None), "sub", None)
    if not email:
        raise HTTPException(status_code=401, detail="Unauthorized")

    user = await user_repo.find_by_email(email)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    user_id = user["id"]
    if workspace.user_id != user_id:
        membership = await workspace_member_repo.find_by_workspace_user(workspace.id, user_id)
        if not membership:
            raise HTTPException(status_code=403, detail="Access denied to this workspace")

    return workspace
