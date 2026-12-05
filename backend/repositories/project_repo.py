from datetime import datetime, timezone
from typing import Any

from lib.tables import Project


def utc_now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


async def find_by_workspace_channel(
    workspace_id: int, comm_provider: str, channel_id: str
) -> dict[str, Any] | None:
    rows = await (
        Project.select()
        .where(
            Project.workspace_id == workspace_id,
            Project.deleted_at.is_null(),
            Project.comm_provider == comm_provider,
            Project.channel_id == channel_id,
        )
        .run()
    )
    return rows[0] if rows else None


async def find_by_uuid(workspace_id: int, uuid: str) -> dict[str, Any] | None:
    rows = await (
        Project.select()
        .where(
            Project.workspace_id == workspace_id,
            Project.uuid == uuid,
            Project.deleted_at.is_null(),
        )
        .run()
    )
    return rows[0] if rows else None


async def find_by_channel(
    workspace_id: int,
    comm_provider: str,
    channel_id: str,
    guild_id: str | None = None,
) -> Project | None:
    """Return the active mapping for a channel within a workspace.

    When ``guild_id`` is supplied, mappings that record a different guild are
    excluded. Mappings with no guild recorded still match.
    Matches either text channel_id or voice_channel_id.
    """
    where = (
        (Project.workspace_id == workspace_id)
        & (Project.comm_provider == comm_provider)
        & ((Project.channel_id == channel_id) | (Project.voice_channel_id == channel_id))
        & (Project.active == True)  # noqa: E712 - Piccolo needs the comparison
        & Project.deleted_at.is_null()
    )
    if guild_id:
        where &= (Project.guild_id == guild_id) | Project.guild_id.is_null()
    return await Project.objects().get(where).run()

async def find_by_comm_channel(
    comm_provider: str,
    channel_id: str,
    guild_id: str | None = None,
) -> Project | None:
    """Return the active mapping for a channel across workspaces."""
    where = (
        (Project.comm_provider == comm_provider)
        & ((Project.channel_id == channel_id) | (Project.voice_channel_id == channel_id))
        & (Project.active == True)  # noqa: E712
        & Project.deleted_at.is_null()
    )
    if guild_id:
        where &= (Project.guild_id == guild_id) | Project.guild_id.is_null()
    return await Project.objects().get(where).run()


async def list_by_workspace(workspace_id: int) -> list[dict[str, Any]]:
    return await (
        Project.select()
        .where(Project.workspace_id == workspace_id, Project.deleted_at.is_null())
        .order_by(Project.updated_on, ascending=False)
        .run()
    )


async def find_by_pm_project(
    workspace_id: int, pm_provider: str, project_id: str
) -> dict[str, Any] | None:
    rows = await (
        Project.select()
        .where(
            Project.workspace_id == workspace_id,
            Project.deleted_at.is_null(),
            Project.pm_provider == pm_provider,
            Project.project_id == project_id,
        )
        .run()
    )
    return rows[0] if rows else None


async def upsert(
    workspace_id: int,
    pm_provider: str,
    project_id: str,
    project_name: str | None,
    project_slug: str | None,
    comm_provider: str,
    channel_id: str,
    guild_id: str | None,
    active: bool = True,
    voice_channel_id: str | None = None,
    ambient_enabled: bool = False,
) -> dict[str, Any]:
    existing = await find_by_pm_project(
        workspace_id, pm_provider, project_id
    )
    if existing:
        row = await (
            Project.update(
                {
                    Project.pm_provider: pm_provider,
                    Project.project_id: project_id,
                    Project.project_name: project_name,
                    Project.project_slug: project_slug,
                    Project.comm_provider: comm_provider,
                    Project.channel_id: channel_id,
                    Project.guild_id: guild_id,
                    Project.voice_channel_id: voice_channel_id,
                    Project.ambient_enabled: ambient_enabled,
                    Project.active: active,
                    Project.updated_on: utc_now(),
                }
            )
            .where(Project.id == existing["id"])
            .returning(*Project.all_columns())
            .run()
        )
        return row[0]

    row = await (
        Project.insert(
            Project(
                workspace_id=workspace_id,
                pm_provider=pm_provider,
                project_id=project_id,
                project_name=project_name,
                project_slug=project_slug,
                comm_provider=comm_provider,
                channel_id=channel_id,
                guild_id=guild_id,
                voice_channel_id=voice_channel_id,
                ambient_enabled=ambient_enabled,
                active=active,
                created_on=utc_now(),
                updated_on=utc_now(),
            )
        )
        .returning(*Project.all_columns())
        .run()
    )
    return row[0]


async def delete_by_uuid(workspace_id: int, uuid: str) -> bool:
    rows = await (
        Project.delete()
        .where(
            Project.workspace_id == workspace_id,
            Project.uuid == uuid,
        )
        .run()
    )
    return bool(rows)


async def delete_by_workspace(workspace_id: int) -> bool:
    rows = await (
        Project.delete()
        .where(Project.workspace_id == workspace_id, Project.deleted_at.is_null())
        .run()
    )
    return bool(rows)
