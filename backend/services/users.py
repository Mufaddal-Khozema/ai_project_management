from __future__ import annotations

import structlog

from litestar.exceptions import HTTPException

from repositories import (
    external_identity_repo,
    payment_repo,
    project_repo,
    user_repo,
    workspace_member_repo,
    workspace_repo,
)
from schemas.user import (
    MergeWorkspaceUserRequest,
    UpdateProfileRequest,
    UserResponse,
    WorkspaceMemberResponse,
)

logger = structlog.get_logger(__name__)

COMMUNICATION_PROVIDERS = {"slack", "discord"}
PROJECT_MANAGEMENT_PROVIDERS = {"jira", "taiga"}


def _identity_side(provider: str) -> str | None:
    if provider in COMMUNICATION_PROVIDERS:
        return "communication"
    if provider in PROJECT_MANAGEMENT_PROVIDERS:
        return "project_management"
    return None


def _user_identity_side(identities: list) -> str | None:
    sides = {_identity_side(identity.provider) for identity in identities}
    sides.discard(None)
    return next(iter(sides)) if len(sides) == 1 else None


async def _account_flags(user_id: int) -> tuple[bool, bool]:
    subscription = await payment_repo.find_by_user_id(user_id)
    workspace = await workspace_repo.find_by_user_id(user_id)
    has_subscription = subscription is not None
    onboarding_completed = workspace is not None and workspace.get("onboarding_completed_at") is not None
    return has_subscription, onboarding_completed


async def get_profile(email: str) -> UserResponse:
    user = await user_repo.find_by_email(email)
    if not user:
        logger.warning("user not found for profile", email=email)
        raise HTTPException(status_code=404, detail="User not found")
    has_subscription, onboarding_completed = await _account_flags(user["id"])
    return UserResponse(
        uuid=user["uuid"],
        email=user["email"],
        status=user["status"],
        name=user.get("name"),
        avatar=user.get("avatar"),
        has_subscription=has_subscription,
        onboarding_completed=onboarding_completed,
        created_on=user["created_on"],
        updated_on=user["updated_on"],
    )


async def list_workspace_members(workspace_id: int) -> list[WorkspaceMemberResponse]:
    memberships = await workspace_member_repo.list_by_workspace(workspace_id)
    members: list[WorkspaceMemberResponse] = []
    for m in memberships:
        member_user = await user_repo.find_by_id(m.user_id)
        if not member_user:
            continue
        identities = await external_identity_repo.list_by_user(member_user.id)
        providers = {identity.provider for identity in identities}
        communication = next(
            (provider for provider in ("slack", "discord") if provider in providers),
            None,
        )
        project_management = next(
            (provider for provider in ("jira", "taiga") if provider in providers),
            None,
        )
        communication_identity = next(
            (identity for identity in identities if identity.provider == communication),
            None,
        )
        project_management_identity = next(
            (identity for identity in identities if identity.provider == project_management),
            None,
        )
        inviter = await user_repo.find_by_id(m.invited_by) if m.invited_by else None
        members.append(
            WorkspaceMemberResponse(
                user_id=member_user.id,
                email=member_user.email,
                name=member_user.name,
                avatar=member_user.avatar,
                role=m.role or "member",
                status=m.status or "pending",
                communication=communication,
                communication_identifier=(
                    communication_identity.username or communication_identity.external_id
                    if communication_identity
                    else None
                ),
                project_management=project_management,
                project_management_identifier=(
                    project_management_identity.username or project_management_identity.external_id
                    if project_management_identity
                    else None
                ),
                expires_at=m.expires_at,
                accepted_at=m.accepted_at,
                created_by=(inviter.name or inviter.email) if inviter else None,
                created_at=m.created_on,
            )
        )
    return members


async def merge_workspace_user(
    workspace_id: int,
    data: MergeWorkspaceUserRequest,
) -> None:
    target_user_id = data.target_user_id
    if target_user_id is None:
        if not (data.target_provider and data.target_external_id):
            raise HTTPException(status_code=400, detail="A target user or provider identity is required")
        target_identity = await external_identity_repo.find_by_provider_external_id(
            data.target_provider, data.target_external_id
        )
        if target_identity is not None and target_identity.user_id is not None:
            target_user_id = target_identity.user_id
        else:
            target_user = await user_repo.create_pending_user(
                email=data.target_email,
                name=data.target_name,
            )
            target_user_id = target_user["id"]
            if target_identity is None:
                await external_identity_repo.create(
                    user_id=target_user_id,
                    provider=data.target_provider,
                    external_id=data.target_external_id,
                    email=data.target_email,
                    name=data.target_name,
                    username=None,
                    avatar=None,
                )
            else:
                await external_identity_repo.reassign_identity(
                    data.target_provider, data.target_external_id, target_user_id
                )
            await workspace_member_repo.add(workspace_id, target_user_id, status="pending")

    if data.source_user_id is None and not (data.source_provider and data.source_external_id):
        raise HTTPException(
            status_code=400,
            detail="A source user or provider identity is required",
        )
    if data.source_user_id is not None and data.source_user_id == target_user_id:
        raise HTTPException(status_code=400, detail="A user cannot be merged into itself")

    workspace = await workspace_repo.find_by_id(workspace_id)
    if workspace is None:
        raise HTTPException(status_code=404, detail="Workspace not found")

    assert target_user_id is not None
    target_membership = await workspace_member_repo.find_by_workspace_user(
        workspace_id, target_user_id
    )
    if target_membership is None and workspace.user_id != target_user_id:
        raise HTTPException(status_code=404, detail="Target user is not in this workspace")
    target_identities = await external_identity_repo.list_by_user(target_user_id)
    target_side = _user_identity_side(target_identities)
    if target_side is None:
        raise HTTPException(status_code=400, detail="Target user must be a partial user")

    if data.source_user_id is not None:
        source_membership = await workspace_member_repo.find_by_workspace_user(
            workspace_id, data.source_user_id
        )
        if source_membership is None and workspace.user_id != data.source_user_id:
            raise HTTPException(status_code=404, detail="Source user is not in this workspace")
        if workspace.user_id == data.source_user_id:
            raise HTTPException(status_code=400, detail="The workspace owner cannot be merged")

        identities = await external_identity_repo.list_by_user(data.source_user_id)
        if not identities:
            raise HTTPException(status_code=400, detail="Source user has no linked provider identity")
        source_side = _user_identity_side(identities)
        if source_side is None or source_side == target_side:
            raise HTTPException(
                status_code=400,
                detail="Only complementary partial users can be merged",
            )
        for identity in identities:
            existing = await external_identity_repo.find_by_provider_external_id(
                identity.provider, identity.external_id
            )
            if existing and existing.user_id not in (None, data.source_user_id, target_user_id):
                raise HTTPException(status_code=409, detail="A provider identity is linked to another user")
        await external_identity_repo.reassign_user_id(data.source_user_id, target_user_id)
        if source_membership is not None:
            await workspace_member_repo.soft_delete(workspace_id, data.source_user_id)
        logger.info(
            "workspace user identities merged",
            workspace_id=workspace_id,
            source_user_id=data.source_user_id,
            target_user_id=target_user_id,
        )
        return

    assert data.source_provider is not None
    assert data.source_external_id is not None
    identity = await external_identity_repo.find_by_provider_external_id(
        data.source_provider, data.source_external_id
    )
    source_side = _identity_side(data.source_provider)
    if source_side is None or source_side == target_side:
        raise HTTPException(
            status_code=400,
            detail="Only complementary partial users can be merged",
        )
    if identity is None:
        await external_identity_repo.create(
            user_id=target_user_id,
            provider=data.source_provider,
            external_id=data.source_external_id,
            email=data.source_email,
            name=data.source_name,
            username=None,
            avatar=None,
        )
        logger.info(
            "catalog provider identity linked to workspace user",
            workspace_id=workspace_id,
            provider=data.source_provider,
            external_id=data.source_external_id,
            target_user_id=target_user_id,
        )
        return
    if identity.user_id not in (None, target_user_id):
        source_membership = await workspace_member_repo.find_by_workspace_user(
            workspace_id, identity.user_id
        )
        if source_membership is None:
            raise HTTPException(status_code=404, detail="Source identity is not in this workspace")
    await external_identity_repo.reassign_identity(
        data.source_provider, data.source_external_id, target_user_id
    )
    logger.info(
        "provider identity linked to workspace user",
        workspace_id=workspace_id,
        provider=data.source_provider,
        external_id=data.source_external_id,
        target_user_id=target_user_id,
    )


async def unmerge_workspace_user(
    workspace_id: int,
    user_id: int,
    provider: str,
) -> None:
    workspace = await workspace_repo.find_by_id(workspace_id)
    if workspace is None:
        raise HTTPException(status_code=404, detail="Workspace not found")
    if workspace.user_id == user_id:
        raise HTTPException(status_code=400, detail="The workspace owner cannot be unmerged")

    membership = await workspace_member_repo.find_by_workspace_user(workspace_id, user_id)
    if membership is None:
        raise HTTPException(status_code=404, detail="User is not in this workspace")

    identities = await external_identity_repo.list_by_user(user_id)
    identity = next((item for item in identities if item.provider == provider), None)
    if identity is None:
        raise HTTPException(status_code=404, detail="Provider identity is not linked to this user")
    if len(identities) < 2:
        raise HTTPException(status_code=400, detail="Only merged users can be unmerged")

    restored_user = await user_repo.create_pending_user(
        email=identity.email,
        name=identity.name,
        avatar=identity.avatar,
    )
    await external_identity_repo.reassign_identity(
        identity.provider,
        identity.external_id,
        restored_user["id"],
    )
    await workspace_member_repo.add(
        workspace_id,
        restored_user["id"],
        role=membership.role,
        status=membership.status,
        invited_by=membership.invited_by,
        expires_at=membership.expires_at,
        accepted_at=membership.accepted_at,
    )
    logger.info(
        "workspace user identity unmerged",
        workspace_id=workspace_id,
        user_id=user_id,
        restored_user_id=restored_user["id"],
        provider=provider,
    )


async def update_profile(email: str, body: UpdateProfileRequest) -> UserResponse:
    user = await user_repo.find_by_email(email)
    if not user:
        logger.warning("user not found for profile update", email=email)
        raise HTTPException(status_code=404, detail="User not found")
    updated = await user_repo.update_profile(user["id"], body.name, body.avatar)
    has_subscription, onboarding_completed = await _account_flags(user["id"])
    return UserResponse(
        uuid=updated["uuid"],
        email=updated["email"],
        status=updated["status"],
        name=updated.get("name"),
        avatar=updated.get("avatar"),
        has_subscription=has_subscription,
        onboarding_completed=onboarding_completed,
        created_on=updated["created_on"],
        updated_on=updated["updated_on"],
    )
