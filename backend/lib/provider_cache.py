from __future__ import annotations

import asyncio
import hashlib
import json
import time
from collections.abc import Awaitable, Callable
from typing import Any, TypeVar

import redis.asyncio as redis
import structlog

from config import settings

logger = structlog.get_logger(__name__)
T = TypeVar("T")
CACHE_PREFIX = "provider:v1"
_client: redis.Redis | None = None
_locks: dict[str, asyncio.Lock] = {}


def _token_fingerprint(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()[:24]


def cache_key(workspace_id: int, provider: str, token: str, kind: str, scope: str = "catalog") -> str:
    return f"{CACHE_PREFIX}:{workspace_id}:{provider}:{_token_fingerprint(token)}:{kind}:{scope}"


async def _redis() -> redis.Redis | None:
    global _client
    if not settings.redis_url:
        return None
    if _client is None:
        try:
            client = redis.from_url(settings.redis_url, socket_connect_timeout=1, socket_timeout=1)
            await client.ping()
            _client = client
        except redis.RedisError:
            logger.warning("provider cache Redis unavailable; using provider APIs directly")
            return None
    return _client


async def get_or_load(key: str, loader: Callable[[], Awaitable[T]], ttl: int | None = None) -> T:
    client = await _redis()
    if client is not None:
        try:
            raw = await client.get(key)
            if raw is not None:
                return json.loads(raw)
        except (redis.RedisError, ValueError, TypeError):
            logger.warning("provider cache read failed", key=key)

    if len(_locks) >= max(settings.provider_cache_max_keys * 2, 100):
        _locks.clear()
    lock = _locks.setdefault(key, asyncio.Lock())
    async with lock:
        if client is not None:
            try:
                raw = await client.get(key)
                if raw is not None:
                    return json.loads(raw)
            except (redis.RedisError, ValueError, TypeError):
                pass
        value = await loader()
        if client is not None and value is not None and value != []:
            try:
                ttl_seconds = ttl or settings.provider_cache_ttl_seconds
                await client.set(key, json.dumps(value, default=str), ex=ttl_seconds)
                parts = key.split(":")
                index = f"{CACHE_PREFIX}:index:{parts[2]}:{parts[3]}"
                await client.zadd(index, {key: time.time()})
                await client.expire(index, ttl_seconds)
                excess = await client.zcard(index) - settings.provider_cache_max_keys
                if excess > 0:
                    old_keys = await client.zrange(index, 0, excess - 1)
                    if old_keys:
                        await client.delete(*old_keys)
                        await client.zrem(index, *old_keys)
            except redis.RedisError:
                logger.warning("provider cache write failed", key=key)
        return value


async def invalidate(workspace_id: int, provider: str) -> None:
    client = await _redis()
    if client is None:
        return
    try:
        for owner_id in {workspace_id, 0}:
            pattern = f"{CACHE_PREFIX}:{owner_id}:{provider}:*"
            async for key in client.scan_iter(match=pattern):
                await client.delete(key)
            await client.delete(f"{CACHE_PREFIX}:index:{owner_id}:{provider}")
    except redis.RedisError:
        logger.warning("provider cache invalidation failed", workspace_id=workspace_id, provider=provider)


def reset_client() -> None:
    global _client
    _client = None
