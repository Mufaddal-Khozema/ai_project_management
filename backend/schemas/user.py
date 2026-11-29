from datetime import datetime
from uuid import UUID

from pydantic import BaseModel


class UserResponse(BaseModel):
    uuid: UUID
    email: str
    status: str
    name: str | None
    avatar: str | None = None
    has_subscription: bool = False
    onboarding_completed: bool = False
    created_on: datetime
    updated_on: datetime


class WorkspaceMemberResponse(BaseModel):
    user_id: int
    email: str | None
    name: str | None
    avatar: str | None = None
    role: str
    status: str
    communication: str | None = None
    communication_identifier: str | None = None
    project_management: str | None = None
    project_management_identifier: str | None = None
    expires_at: datetime | None = None
    accepted_at: datetime | None = None
    created_by: str | None = None
    created_at: datetime | None = None


class WorkspaceMembersResponse(BaseModel):
    members: list[WorkspaceMemberResponse]


class MergeWorkspaceUserRequest(BaseModel):
    target_user_id: int | None = None
    target_provider: str | None = None
    target_external_id: str | None = None
    target_name: str | None = None
    target_email: str | None = None
    source_user_id: int | None = None
    source_provider: str | None = None
    source_external_id: str | None = None
    source_name: str | None = None
    source_email: str | None = None


class UnmergeWorkspaceUserRequest(BaseModel):
    user_id: int
    provider: str


class UpdateProfileRequest(BaseModel):
    name: str | None = None
    avatar: str | None = None


class UserStatusHistoryResponse(BaseModel):
    id: int
    user_id: int
    status: str
    changed_at: datetime
