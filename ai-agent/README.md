# SmartChatAI — Render self-hosted services

This directory contains the authenticated token API and the LiveKit Agents worker.

## Architecture

- The public FastAPI service validates each user's Supabase access token against Supabase Auth.
- It issues a short-lived LiveKit token scoped to one newly generated room.
- The token explicitly dispatches the `smartchat-ai` agent when that room is first created.
- A separate Render Background Worker runs the agent continuously.
- The agent uses LiveKit Inference with `openai/gpt-realtime-2.1` and the `marin` voice.
- No Supabase service-role key or LiveKit secret is exposed to the browser.

## Render services

The repository's root `render.yaml` defines two services:

1. `smartchat-ai-api` — public FastAPI token endpoint.
2. `smartchat-ai-worker` — always-on LiveKit agent worker.

Both use Render's `starter` compute plan. Current listed compute pricing starts at about $7/month per service, or about $14/month total before taxes/other usage. LiveKit Inference usage is billed separately. Render Background Workers are not available on the Free plan.

## Required environment variables

Set these in Render for both services:

- `LIVEKIT_URL`: LiveKit server URL (wss://...).
- `LIVEKIT_API_KEY`: LiveKit API key.
- `LIVEKIT_API_SECRET`: LiveKit API secret.
- `SUPABASE_URL`: already set by the Blueprint for the API.
- `SUPABASE_ANON_KEY`: Supabase publishable/anon key for this project.
- `ALLOWED_ORIGINS`: `https://mrnehemiah.github.io` (API service only).

Never commit secret values or paste them into chat.

## Deploy

1. Connect `mrnehemiah/smart-chat` to Render.
2. Create a Blueprint from the repository's `render.yaml`.
3. Review the two paid services and confirm the displayed price before selecting **Apply**.
4. Enter the LiveKit credentials and Supabase publishable/anon key in Render's secret fields.
5. Deploy both services.
6. Verify `https://smartchat-ai-api.onrender.com/healthz` returns HTTP 200.
7. The GitHub Pages frontend is configured to call `https://smartchat-ai-api.onrender.com`.

If Render assigns a different API hostname, update the `smartchat-ai-api` meta tag in `ai-voice.html`.

## Local run

Install dependencies in a Python virtual environment:

```bash
cd ai-agent
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

Run the API in one terminal:

```bash
uvicorn app:app --host 0.0.0.0 --port 10000
```

Run the worker in another terminal:

```bash
python agent.py dev
```

Provide all required environment variables to both processes. For production, use Render's secret environment-variable fields.
