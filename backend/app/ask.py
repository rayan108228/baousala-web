"""
POST /api/ask  – Ask Baousala a question. Signed-in users only.
The answer is streamed back as Server-Sent Events:
   event: sources  -> the numbered sources used
   event: delta    -> a piece of the answer text
   event: done / error
Questions are NOT saved anywhere on our server.
"""
import json
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import ConfigDict, BaseModel, Field

from .auth import current_user
from .rag import KB, source_link, stream_answer
from .security import RateLimiter

router = APIRouter(prefix="/api", tags=["ask"])
ask_limit = RateLimiter(max_attempts=25, window_seconds=5 * 60)  # 25 questions per 5 minutes per user


class Msg(BaseModel):
    model_config = ConfigDict(extra="forbid")  # unknown fields are refused (no field tampering)
    role: Literal["user", "assistant"]
    content: str = Field(max_length=4000)


class AskIn(BaseModel):
    model_config = ConfigDict(extra="forbid")  # unknown fields are refused (no field tampering)
    question: str = Field(min_length=2, max_length=1000)
    history: list[Msg] = Field(default_factory=list, max_length=12)


def sse(event: str, data) -> str:
    return f"event: {event}\ndata: {json.dumps(data, ensure_ascii=False)}\n\n"


@router.post("/ask")
def ask(data: AskIn, user=Depends(current_user)):
    key = f"user:{user['id']}"
    wait = ask_limit.blocked(key)
    if wait:
        raise HTTPException(429, {"code": "tooMany", "wait": wait})
    ask_limit.hit(key)
    if not KB.ready:
        KB.load()
        if not KB.ready:
            raise HTTPException(503, {"code": "kbNotReady"})

    question = " ".join(data.question.split())
    history = [m.model_dump() for m in data.history]
    # Short follow-ups ("and on weekends?") are searched together with the previous question.
    last_user = next((m["content"] for m in reversed(history) if m["role"] == "user"), "")
    search_text = f"{last_user} {question}" if len(question.split()) < 6 and last_user else question

    def events():
        try:
            sources = KB.retrieve(search_text)
            yield sse("sources", [
                {"n": n, "title": c["title"], "kind": c["kind"], "url": source_link(c), "page": c["page"]}
                for n, c in enumerate(sources, start=1)
            ])
            for piece in stream_answer(question, history, sources):
                yield sse("delta", piece)
            yield sse("done", {})
        except Exception:
            yield sse("error", {"code": "aiBusy"})

    return StreamingResponse(events(), media_type="text/event-stream", headers={"X-Accel-Buffering": "no"})
