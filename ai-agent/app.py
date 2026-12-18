import asyncio
import json
import os
import secrets
from contextlib import asynccontextmanager, suppress
from datetime import timedelta
from typing import Optional

import httpx
from fastapi import FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from livekit import api

from agent import AGENT_NAME, server as agent_server


def required_env(name: str) -> str:
    value = os.getenv(name, "").strip()
    if not value:
        raise RuntimeError(f"Missing required environment variable: {name}")
    return value


SUPABASE_URL = os.getenv("SUPABASE_URL", "").rstrip("/")
SUPABASE_ANON_KEY = os.getenv("SUPABASE_ANON_KEY", "")
LIVEKIT_URL = os.getenv("LIVEKIT_URL", "")
LIVEKIT_API_KEY = os.getenv("LIVEKIT_API_KEY", "")
LIVEKIT_API_SECRET = os.getenv("LIVEKIT_API_SECRET", "")

origins = [
    item.strip()
    for item in os.getenv(
        "ALLOWED_ORIGINS",
        "https://mrnehemiah.github.io,http://localhost:8000,http://127.0.0.1:8000",
    ).split(",")
    if item.strip()
]


@asynccontextmanager
async def lifespan(app: FastAPI):
    required_env("LIVEKIT_URL")
    required_env("LIVEKIT_API_KEY")
    required_env("LIVEKIT_API_SECRET")
    required_env("SUPABASE_URL")
    required_env("SUPABASE_ANON_KEY")

    worker_task = asyncio.create_task(agent_server.run(), name="livekit-agent-worker")
    app.state.worker_task = worker_task
    await asyncio.sleep(0.5)
    if worker_task.done():
        error = worker_task.exception()
        raise RuntimeError(f"LiveKit agent worker failed to start: {error!r}")

    yield

    worker_task.cancel()
    with suppress(asyncio.CancelledError):
        await asyncio.wait_for(worker_task, timeout=10)


app = FastAPI(
    title="SmartChatAI service",
    version="1.0.0",
    docs_url=None,
    redoc_url=None,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)


class TokenRequest(BaseModel):
    displayName: Optional[str] = Field(default="SmartChat User", max_length=64)


@app.get("/healthz")
async def healthz():
    worker_task = getattr(app.state, "worker_task", None)
    if worker_task is None or worker_task.done():
        raise HTTPException(status_code=503, detail="Agent worker is not running")
    return {"status": "ok", "agent": AGENT_NAME, "worker": "running"}


async def get_authenticated_user(authorization: str) -> dict:
    if not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Authentication required")

    access_token = authorization.removeprefix("Bearer ").strip()
    if not access_token:
        raise HTTPException(status_code=401, detail="Authentication required")

    headers = {
        "apikey": SUPABASE_ANON_KEY,
        "Authorization": f"Bearer {access_token}",
    }
    try:
        async with httpx.AsyncClient(timeout=8.0) as client:
            response = await client.get(f"{SUPABASE_URL}/auth/v1/user", headers=headers)
    except httpx.HTTPError:
        raise HTTPException(status_code=503, detail="Authentication service unavailable")

    if response.status_code != 200:
        raise HTTPException(status_code=401, detail="Session expired or invalid")

    user = response.json()
    if not user.get("id"):
        raise HTTPException(status_code=401, detail="Invalid user session")
    return user


@app.post("/token")
async def create_token(
    payload: TokenRequest,
    authorization: str = Header(default=""),
):
    user = await get_authenticated_user(authorization)
    user_id = str(user["id"])

    # Unique room and identity per session prevent collisions across devices/tabs.
    suffix = secrets.token_hex(6)
    room_name = f"smartchat-ai-{user_id[:12]}-{suffix}"
    identity = f"user-{user_id[:8]}-{suffix}"
    display_name = (payload.displayName or "SmartChat User").strip()[:64] or "SmartChat User"

    metadata = json.dumps(
        {"user_id": user_id, "locale": "sw", "source": "smartchat-web"},
        separators=(",", ":"),
    )

    token = (
        api.AccessToken(LIVEKIT_API_KEY, LIVEKIT_API_SECRET)
        .with_identity(identity)
        .with_name(display_name)
        .with_grants(
            api.VideoGrants(
                room_join=True,
                room=room_name,
                can_publish=True,
                can_subscribe=True,
                can_publish_data=False,
                can_publish_sources=["microphone"],
            )
        )
        .with_room_config(
            api.RoomConfiguration(
                agents=[
                    api.RoomAgentDispatch(
                        agent_name=AGENT_NAME,
                        metadata=metadata,
                    )
                ]
            )
        )
        .with_ttl(timedelta(minutes=10))
    )

    return {
        "serverUrl": LIVEKIT_URL,
        "participantToken": token.to_jwt(),
        "roomName": room_name,
    }
