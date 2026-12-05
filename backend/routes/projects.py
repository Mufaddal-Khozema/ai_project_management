from __future__ import annotations

import structlog

from litestar import Router, delete, get, put
from litestar.di import Provide
from litestar.exceptions import HTTPException

from lib.dependencies import provide_workspace
from lib.tables import Workspace
from schemas.project import (
    DeleteProjectResponse,
    ProjectResponse,
    UpsertProjectRequest,
)
from services import projects as project_service

logger = structlog.get_logger(__name__)


@get(
    "/projects",
    sync_to_thread=False,
    operation_id="listProjectMappings",
    dependencies={"workspace": Provide(provide_workspace)},
)
async def list_projects(workspace: Workspace) -> list[ProjectResponse]:
    try:
        return await project_service.list_mappings(workspace.id)
    except HTTPException:
        raise
    except Exception:
        logger.exception("project mapping list failed")
        raise HTTPException(status_code=500, detail="Internal server error")


@put(
    "/projects",
    sync_to_thread=False,
    operation_id="upsertProjectMapping",
    dependencies={"workspace": Provide(provide_workspace)},
)
async def upsert_project(
    data: UpsertProjectRequest,
    workspace: Workspace,
) -> ProjectResponse:
    try:
        return await project_service.upsert_mapping(data, workspace.id)
    except HTTPException:
        raise
    except Exception:
        logger.exception("project mapping upsert failed")
        raise HTTPException(status_code=500, detail="Internal server error")


@get(
    "/projects/{uuid:str}",
    sync_to_thread=False,
    operation_id="getProjectMapping",
    dependencies={"workspace": Provide(provide_workspace)},
)
async def get_project(uuid: str, workspace: Workspace) -> ProjectResponse:
    try:
        return await project_service.get_mapping(uuid, workspace.id)
    except HTTPException:
        raise
    except Exception:
        logger.exception("project mapping get failed")
        raise HTTPException(status_code=500, detail="Internal server error")


@delete(
    "/projects/{uuid:str}",
    sync_to_thread=False,
    status_code=200,
    operation_id="deleteProjectMapping",
    dependencies={"workspace": Provide(provide_workspace)},
)
async def delete_project(uuid: str, workspace: Workspace) -> DeleteProjectResponse:
    try:
        await project_service.delete_mapping(uuid, workspace.id)
        return DeleteProjectResponse(message="deleted")
    except HTTPException:
        raise
    except Exception:
        logger.exception("project mapping delete failed")
        raise HTTPException(status_code=500, detail="Internal server error")


router = Router(
    path="",
    route_handlers=[list_projects, upsert_project, get_project, delete_project],
    tags=["projects"],
)
