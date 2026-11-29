from __future__ import annotations

from litestar.exceptions import HTTPException

from repositories import payment_repo, user_repo, workspace_member_repo, workspace_repo
from schemas.workspace import WorkspaceItemResponse, WorkspaceListResponse
from services import payments as payment_service


async def list_workspaces_for_user(email: str) -> WorkspaceListResponse:
    user = await user_repo.find_by_email(email)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    user_id = user["id"]
    memberships = await workspace_member_repo.list_by_user(user_id)
    workspace_ids = [m.workspace_id for m in memberships]

    owned = await workspace_repo.find_by_user_id(user_id)
    if owned and owned["id"] not in workspace_ids:
        workspace_ids.append(owned["id"])

    if not workspace_ids:
        return WorkspaceListResponse(workspaces=[])

    workspaces = await workspace_repo.find_by_ids(workspace_ids)
    role_by_ws = {m.workspace_id: m.role for m in memberships}

    results: list[WorkspaceItemResponse] = []
    for ws in workspaces:
        role = "owner" if ws.user_id == user_id else role_by_ws.get(ws.id, "member")
        sub = await payment_repo.find_by_user_id(ws.user_id)
        results.append(
            WorkspaceItemResponse(
                uuid=ws.uuid,
                company_name=ws.company_name,
                role=role,
                plan_name=sub.get("plan_name") if sub else None,
                subscription_status=sub.get("status") if sub else None,
            )
        )

    return WorkspaceListResponse(workspaces=results)


async def delete_workspace(email: str, confirmation: str) -> None:
    if confirmation != "DELETE":
        raise HTTPException(status_code=400, detail="Type DELETE to confirm workspace deletion")

    user = await user_repo.find_by_email(email)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    workspace = await workspace_repo.find_by_user_id(user["id"])
    if not workspace:
        raise HTTPException(status_code=404, detail="Workspace not found")

    await payment_service.cancel_subscription_immediately(email)
    deleted = await workspace_repo.soft_delete(workspace["id"], workspace_repo.utc_now())
    if not deleted:
        raise HTTPException(status_code=409, detail="Workspace was already deleted")
