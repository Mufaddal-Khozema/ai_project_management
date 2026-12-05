from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field


class UpsertProjectRequest(BaseModel):
    project_name: str | None = Field(default=None, max_length=255)
    pm_provider: Literal["taiga", "jira"] = "taiga"
    project_id: str = Field(min_length=1, max_length=255)
    comm_provider: Literal["discord", "slack"] = "discord"
    channel_id: str = Field(min_length=1, max_length=255)
    active: bool = True
    voice_channel_id: str | None = None
    ambient_enabled: bool = False


class DeleteProjectResponse(BaseModel):
    message: str


class ProjectResponse(BaseModel):
    uuid: UUID
    pm_provider: str
    project_id: str
    project_name: str | None = None
    project_slug: str | None = None
    comm_provider: str
    guild_id: str | None = None
    channel_id: str
    voice_channel_id: str | None = None
    ambient_enabled: bool = False
    active: bool
    created_on: datetime
    updated_on: datetime
