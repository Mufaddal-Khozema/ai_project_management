from __future__ import annotations

import structlog

from litestar import Request, Router, get, patch, post
from litestar.di import Provide
from litestar.exceptions import HTTPException

from lib.dependencies import provide_workspace
from lib.tables import Workspace
from schemas.user import (
    MergeWorkspaceUserRequest,
    UnmergeWorkspaceUserRequest,
    UpdateProfileRequest,
    UserResponse,
    WorkspaceMembersResponse,
    WorkspaceMemberResponse,
)
from services import users as user_service

logger = structlog.get_logger(__name__)


@get(
    "/users",
    sync_to_thread=False,
    operation_id="listWorkspaceUsers",
    dependencies={"workspace": Provide(provide_workspace)},
)
async def list_workspace_users(workspace: Workspace) -> WorkspaceMembersResponse:
    try:
        members = await user_service.list_workspace_members(workspace.id)
        return WorkspaceMembersResponse(members=members)
    except HTTPException:
        raise
    except Exception:
        logger.exception("list workspace users failed")
        raise HTTPException(status_code=500, detail="Internal server error")


@post(
    "/users/merge",
    sync_to_thread=False,
    operation_id="mergeWorkspaceUser",
    dependencies={"workspace": Provide(provide_workspace)},
    status_code=204,
)
async def merge_workspace_user(
    workspace: Workspace,
    data: MergeWorkspaceUserRequest,
) -> None:
    try:
        await user_service.merge_workspace_user(workspace.id, data)
    except HTTPException:
        raise
    except Exception:
        logger.exception("merge workspace user failed")
        raise HTTPException(status_code=500, detail="Internal server error")


@post(
    "/users/unmerge",
    sync_to_thread=False,
    operation_id="unmergeWorkspaceUser",
    dependencies={"workspace": Provide(provide_workspace)},
    status_code=204,
)
async def unmerge_workspace_user(
    workspace: Workspace,
    data: UnmergeWorkspaceUserRequest,
) -> None:
    try:
        await user_service.unmerge_workspace_user(workspace.id, data.user_id, data.provider)
    except HTTPException:
        raise
    except Exception:
        logger.exception("unmerge workspace user failed")
        raise HTTPException(status_code=500, detail="Internal server error")


@get("/users/me", operation_id="getCurrentUser")
async def get_current_user(request: Request) -> UserResponse:
    try:
        email = request.user.sub
        return await user_service.get_profile(email)
    except HTTPException:
        raise
    except Exception:
        logger.exception("get current user failed")
        raise HTTPException(status_code=500, detail="Internal server error")


@patch("/users/me", operation_id="updateCurrentUser")
async def update_current_user(
    request: Request,
    data: UpdateProfileRequest,
) -> UserResponse:
    try:
        email = request.user.sub
        return await user_service.update_profile(email, data)
    except HTTPException:
        raise
    except Exception:
        logger.exception("update current user failed")
        raise HTTPException(status_code=500, detail="Internal server error")


router = Router(
    path="",
    route_handlers=[
        list_workspace_users,
        merge_workspace_user,
        unmerge_workspace_user,
        get_current_user,
        update_current_user,
    ],
    tags=["users"],
)
