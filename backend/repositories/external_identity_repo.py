import uuid as uuid_lib
from datetime import datetime, timezone
from typing import Any

from lib.tables import ExternalIdentity


def utc_now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


async def find_by_provider_external_id(
    provider: str, external_id: str
) -> ExternalIdentity | None:
    return await (
        ExternalIdentity.objects()
        .get(
            (ExternalIdentity.provider == provider)
            & (ExternalIdentity.external_id == external_id)
        )
        .run()
    )


async def find_user_id_by_provider_external_id(provider: str, external_id: str) -> int | None:
    row = await find_by_provider_external_id(provider, external_id)
    if row is None or row.user_id is None:
        return None
    return row.user_id


async def list_by_user(user_id: int) -> list[ExternalIdentity]:
    return await (
        ExternalIdentity.objects()
        .where(ExternalIdentity.user_id == user_id)
        .run()
    )


async def reassign_user_id(source_user_id: int, target_user_id: int) -> int:
    rows = await (
        ExternalIdentity.update({ExternalIdentity.user_id: target_user_id})
        .where(ExternalIdentity.user_id == source_user_id)
        .returning(ExternalIdentity.id)
        .run()
    )
    return len(rows)


async def reassign_identity(
    provider: str, external_id: str, target_user_id: int
) -> None:
    await (
        ExternalIdentity.update({ExternalIdentity.user_id: target_user_id})
        .where(
            (ExternalIdentity.provider == provider)
            & (ExternalIdentity.external_id == external_id)
        )
        .run()
    )


async def create(
    user_id: int,
    provider: str,
    external_id: str,
    email: str | None,
    name: str | None,
    username: str | None,
    avatar: str | None,
) -> dict[str, Any]:
    row = await (
        ExternalIdentity.insert(
            ExternalIdentity(
                uuid=uuid_lib.uuid4(),
                user_id=user_id,
                provider=provider,
                external_id=external_id,
                email=email,
                name=name,
                username=username,
                avatar=avatar,
                created_on=utc_now(),
                updated_on=utc_now(),
            )
        )
        .returning(*ExternalIdentity.all_columns())
        .run()
    )
    return row[0]
