# SmartChatAI — Render self-hosted service

This service runs the SmartChatAI LiveKit agent and issues short-lived participant tokens
for authenticated SmartChat users.

## Architecture

- FastAPI validates the user's Supabase access token against Supabase Auth.
- The service issues a short-lived LiveKit token restricted to one generated room.
- The token dispatches the `smartchat-ai` agent when that room is first created.
- The agent runs on this Render service and uses LiveKit Inference with
  `openai/gpt-realtime-2.1` and the `marin` voice.
- No Supabase service-role key or LiveKit secret is exposed to the browser.

## Render environment variables

Set these in the Render service's Environment page:

- `LIVEKIT_URL`: LiveKit server URL (wss://...).
- `LIVEKIT_API_KEY`: LiveKit API key.
- `LIVEKIT_API_SECRET`: LiveKit API secret.
- `SUPABASE_URL`: already set by the Blueprint.
- `SUPABASE_ANON_KEY`: the Supabase publishable/anon key for this project.
- `ALLOWED_ORIGINS`: `https://mrnehemiah.github.io`.

Never commit secret values or paste them into chat.

## Deploy

1. Connect the `mrnehemiah/smart-chat` GitHub repository to Render.
2. Create a Blueprint from the repository's `render.yaml`.
3. Add the required environment variables when prompted.
4. Deploy the service and verify `/healthz` returns HTTP 200.
5. Configure the frontend API URL in `ai-voice.html` if Render assigns a different service name.

The Blueprint uses Render's Free plan for initial validation. Free web services spin down after
15 minutes without inbound traffic and are not suitable for production voice sessions.
Upgrade the service to an always-on paid compute plan before relying on it in production.
Render currently lists paid web compute from $7/month; LiveKit Inference usage is billed separately.

## Local run

```bash
cd ai-agent
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
export LIVEKIT_URL='wss://your-project.livekit.cloud'
export LIVEKIT_API_KEY='...'
export LIVEKIT_API_SECRET='...'
export SUPABASE_URL='https://your-project.supabase.co'
export SUPABASE_ANON_KEY='...'
uvicorn app:app --host 0.0.0.0 --port 10000
```

For production, use the Render dashboard's secret environment-variable fields rather than a local
`.env` file or committed credentials.
