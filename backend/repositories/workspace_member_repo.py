from datetime import datetime, timezone

from lib.tables import WorkspaceMember


def utc_now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


async def find_by_workspace_user(
    workspace_id: int, user_id: int
) -> WorkspaceMember | None:
    return await (
        WorkspaceMember.objects()
        .where(
            WorkspaceMember.workspace_id == workspace_id,
            WorkspaceMember.user_id == user_id,
            WorkspaceMember.deleted_at.is_null(),
        )
        .first()
        .run()
    )


async def add(
    workspace_id: int,
    user_id: int,
    role: str = "member",
    status: str = "pending",
    *,
    invited_by: int | None = None,
    expires_at: datetime | None = None,
    accepted_at: datetime | None = None,
) -> WorkspaceMember:
    existing = await find_by_workspace_user(workspace_id, user_id)
    if existing:
        updates: dict = {}
        if invited_by is not None and existing.invited_by is None:
            updates[WorkspaceMember.invited_by] = invited_by
        if expires_at is not None and existing.expires_at is None:
            updates[WorkspaceMember.expires_at] = expires_at
        if accepted_at is not None and existing.accepted_at is None:
            updates[WorkspaceMember.accepted_at] = accepted_at
        if updates:
            updates[WorkspaceMember.updated_on] = utc_now()
            row = await (
                WorkspaceMember.update(updates)
                .where(WorkspaceMember.id == existing.id)
                .returning(*WorkspaceMember.all_columns())
                .run()
            )
            return WorkspaceMember(**row[0])
        return existing

    row = await (
        WorkspaceMember.insert(
            WorkspaceMember(
                workspace_id=workspace_id,
                user_id=user_id,
                role=role,
                status=status,
                invited_by=invited_by,
                expires_at=expires_at,
                accepted_at=accepted_at,
                created_on=utc_now(),
                updated_on=utc_now(),
            )
        )
        .returning(*WorkspaceMember.all_columns())
        .run()
    )
    return WorkspaceMember(**row[0])


async def list_by_workspace(workspace_id: int) -> list[WorkspaceMember]:
    return await (
        WorkspaceMember.objects()
        .where(WorkspaceMember.workspace_id == workspace_id, WorkspaceMember.deleted_at.is_null())
        .run()
    )


async def list_by_user(user_id: int) -> list[WorkspaceMember]:
    return await (
        WorkspaceMember.objects()
        .where(WorkspaceMember.user_id == user_id, WorkspaceMember.deleted_at.is_null())
        .run()
    )


async def update(
    workspace_id: int,
    user_id: int,
    *,
    role: str | None = None,
    status: str | None = None,
    accepted_at: datetime | None = None,
) -> WorkspaceMember | None:
    updates: dict = {WorkspaceMember.updated_on: utc_now()}
    if role is not None:
        updates[WorkspaceMember.role] = role
    if status is not None:
        updates[WorkspaceMember.status] = status
    if accepted_at is not None:
        updates[WorkspaceMember.accepted_at] = accepted_at
    rows = await (
        WorkspaceMember.update(updates)
        .where(
            WorkspaceMember.workspace_id == workspace_id,
            WorkspaceMember.user_id == user_id,
            WorkspaceMember.deleted_at.is_null(),
        )
        .returning(*WorkspaceMember.all_columns())
        .run()
    )
    return WorkspaceMember(**rows[0]) if rows else None


async def soft_delete(workspace_id: int, user_id: int) -> bool:
    rows = await (
        WorkspaceMember.update(
            {
                WorkspaceMember.deleted_at: utc_now(),
                WorkspaceMember.updated_on: utc_now(),
            }
        )
        .where(
            WorkspaceMember.workspace_id == workspace_id,
            WorkspaceMember.user_id == user_id,
            WorkspaceMember.deleted_at.is_null(),
        )
        .run()
    )
    return bool(rows)


async def remove(workspace_id: int, user_id: int) -> bool:
    rows = await (
        WorkspaceMember.delete()
        .where(WorkspaceMember.workspace_id == workspace_id, WorkspaceMember.user_id == user_id)
        .run()
    )
    return bool(rows)
