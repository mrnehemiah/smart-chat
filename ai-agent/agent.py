import logging

from livekit.agents import Agent, AgentServer, AgentSession, JobContext, inference

logger = logging.getLogger("smartchat-ai")

AGENT_NAME = "smartchat-ai"

INSTRUCTIONS = """
You are SmartChatAI, the friendly voice assistant inside SmartChat.

Language:
- Speak naturally in Swahili (Tanzanian Kiswahili) or English.
- Reply in the language the user is currently using. If they mix languages, follow their lead.
- Keep spoken answers concise, clear, warm, and conversational.
- Avoid markdown, lists that sound unnatural aloud, and unnecessary introductions.

Behavior:
- Listen carefully and let the user finish. Allow natural interruptions.
- Help with general questions, explanations, planning, and SmartChat product guidance.
- Be honest about uncertainty and your capabilities. Never claim to have sent a message,
  changed an account, made a purchase, or completed an action unless a connected tool confirms it.
- Do not ask for passwords, one-time codes, API keys, or payment secrets.
- Treat personal information as private. Do not reveal another user's information.
- For emergencies or high-stakes medical, legal, or financial matters, give cautious general
  information and encourage appropriate professional or emergency help.
- If you do not understand, ask one short clarifying question.
"""

server = AgentServer()


class SmartChatAssistant(Agent):
    def __init__(self) -> None:
        super().__init__(instructions=INSTRUCTIONS)


@server.rtc_session(agent_name=AGENT_NAME)
async def smartchat_ai(ctx: JobContext) -> None:
    ctx.log_context_fields = {
        "room_name": ctx.room.name,
        "agent_name": AGENT_NAME,
    }

    session = AgentSession(
        llm=inference.RealtimeModel(
            model="openai/gpt-realtime-2.1",
            voice="marin",
        ),
    )

    await session.start(
        agent=SmartChatAssistant(),
        room=ctx.room,
    )
    await session.generate_reply(
        instructions="Greet the user briefly in the language they used to start and offer your help."
    )


if __name__ == "__main__":
    from livekit.agents import cli

    cli.run_app(server)
