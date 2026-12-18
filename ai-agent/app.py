import json
import os
import secrets
from datetime import timedelta
from typing import Optional

import httpx
from fastapi import FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from livekit import api


SUPABASE_URL = os.getenv("SUPABASE_URL", "").rstrip("/")
SUPABASE_ANON_KEY = os.getenv("SUPABASE_ANON_KEY", "")
LIVEKIT_URL = os.getenv("LIVEKIT_URL", "")
LIVEKIT_API_KEY = os.getenv("LIVEKIT_API_KEY", "")
LIVEKIT_API_SECRET = os.getenv("LIVEKIT_API_SECRET", "")

origins = [
    item.strip()
    for item in os.getenv("ALLOWED_ORIGINS", "https://mrnehemiah.github.io").split(",")
    if item.strip()
]

app = FastAPI(
    title="SmartChatAI token service",
    version="1.0.0",
    docs_url=None,
    redoc_url=None,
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
    return {"status": "ok", "service": "smartchat-ai-api"}


async def get_authenticated_user(authorization: str) -> dict:
    if not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Authentication required")

    access_token = authorization.removeprefix("Bearer ").strip()
    if not access_token:
        raise HTTPException(status_code=401, detail="Authentication required")

    if not SUPABASE_URL or not SUPABASE_ANON_KEY:
        raise HTTPException(status_code=503, detail="Authentication service is not configured")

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
    if not all([LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET]):
        raise HTTPException(status_code=503, detail="LiveKit is not configured")

    user_id = str(user["id"])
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
                        agent_name="smartchat-ai",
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
