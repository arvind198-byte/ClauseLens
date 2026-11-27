import asyncio
import json
import logging
import os
import re
from pathlib import Path
from time import perf_counter
from urllib.error import URLError
from urllib.request import Request, urlopen

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from google import genai
from google.genai import types

from .database import (
    add_message,
    claim_legacy_sessions,
    create_session,
    delete_session,
    get_history,
    get_session,
    list_sessions,
    rename_session,
    reset_session,
    save_feedback,
    update_session_policy,
    update_session_risk_level,
)
from .prompts import (
    SYSTEM_INSTRUCTION,
    build_analysis_prompt,
    build_chat_prompt,
    load_knowledge_base,
)

# ---------- Configuration ----------

PROJECT_ROOT = Path(__file__).resolve().parents[2]
load_dotenv(PROJECT_ROOT / ".env")

MODEL_NAME = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")
MAX_POLICY_CHARS = 80_000
MAX_MESSAGE_CHARS = 4_000
GEMINI_TIMEOUT_SECONDS = 45

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("clauselens")

_gemini_client = None


def get_gemini_client():
    """Create the Gemini client lazily so a missing key gives a clear API error."""
    global _gemini_client

    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        raise HTTPException(
            status_code=503,
            detail="Gemini API key is not configured. Add GEMINI_API_KEY to your .env file.",
        )

    if _gemini_client is None:
        _gemini_client = genai.Client(api_key=api_key)

    return _gemini_client


def generate_gemini_text(prompt: str) -> str:
    """Synchronous SDK call; called in a worker thread by the async endpoint."""
    client = get_gemini_client()

    response = client.models.generate_content(
        model=MODEL_NAME,
        contents=prompt,
        config=types.GenerateContentConfig(
            system_instruction=SYSTEM_INSTRUCTION,
            max_output_tokens=3500,
        ),
    )

    answer = (response.text or "").strip()
    if not answer:
        raise RuntimeError("Gemini returned an empty response.")

    return answer


async def ask_gemini(prompt: str) -> str:
    """Apply a timeout and expose useful, non-sensitive API errors."""
    try:
        return await asyncio.wait_for(
            asyncio.to_thread(generate_gemini_text, prompt),
            timeout=GEMINI_TIMEOUT_SECONDS,
        )
    except HTTPException:
        raise
    except asyncio.TimeoutError:
        raise HTTPException(
            status_code=504,
            detail="The AI request took too long. Please try again.",
        )
    except Exception as exc:
        error_text = str(exc).lower()
        logger.exception("Gemini request failed")

        if "429" in error_text or "resource_exhausted" in error_text:
            raise HTTPException(
                status_code=429,
                detail="Gemini rate limit or quota reached. Check your API quota and try again later.",
            )

        if "api key" in error_text or "permission denied" in error_text:
            raise HTTPException(
                status_code=502,
                detail="Gemini rejected the request. Check your API key and model access.",
            )

        raise HTTPException(
            status_code=502,
            detail="The AI provider could not complete the request. Please try again.",
        )


# ---------- Helpers ----------


def extract_risk_level(analysis: str) -> str:
    """Extract the overall risk assessment from AI analysis text."""
    lower = analysis.lower()
    for section in lower.split("##"):
        if "risk assessment" in section or "risk level" in section:
            if "high" in section:
                return "high"
            if "moderate" in section:
                return "moderate"
            if "low" in section:
                return "low"
    if "overall risk: high" in lower or "**high**" in lower[:2000]:
        return "high"
    if "overall risk: moderate" in lower or "**moderate**" in lower[:2000]:
        return "moderate"
    if "overall risk: low" in lower or "**low**" in lower[:2000]:
        return "low"
    return "unclear"


def fetch_url_text(url: str, max_bytes: int = 500_000) -> str:
    """Fetch a URL and return its visible text content."""
    if not url.startswith(("http://", "https://")):
        raise ValueError("URL must start with http:// or https://")

    req = Request(url, headers={"User-Agent": "ClauseLens/0.3 (policy-analyzer)"})
    try:
        with urlopen(req, timeout=20) as resp:
            content_type = resp.headers.get("Content-Type", "")
            raw = resp.read(max_bytes)
    except URLError as exc:
        raise ValueError(f"Could not fetch URL: {exc.reason}")
    except Exception as exc:
        raise ValueError(f"Could not fetch URL: {exc}")

    text = raw.decode("utf-8", errors="replace")
    if "html" in content_type.lower():
        text = re.sub(r"<script[^>]*>.*?</script>", " ", text, flags=re.DOTALL | re.IGNORECASE)
        text = re.sub(r"<style[^>]*>.*?</style>", " ", text, flags=re.DOTALL | re.IGNORECASE)
        text = re.sub(r"<[^>]+>", " ", text)
        text = re.sub(r"&[a-zA-Z]+;", " ", text)
        text = re.sub(r"\s+", " ", text).strip()

    if len(text) < 50:
        raise ValueError("The page did not contain enough text to analyze.")
    return text[:MAX_POLICY_CHARS]


# ---------- API schemas ----------

class PolicyAnalysisRequest(BaseModel):
    policy_text: str = Field(min_length=1, max_length=MAX_POLICY_CHARS)
    session_id: str | None = None
    source_name: str | None = Field(default=None, max_length=200)


class ChatRequest(BaseModel):
    session_id: str = Field(min_length=1, max_length=100)
    message: str = Field(min_length=1, max_length=MAX_MESSAGE_CHARS)


class FeedbackRequest(BaseModel):
    session_id: str = Field(min_length=1, max_length=100)
    rating: int = Field(ge=1, le=5)
    comment: str | None = Field(default=None, max_length=2000)


class SessionCreateRequest(BaseModel):
    title: str = Field(default="New Chat", min_length=1, max_length=200)


class SessionUpdateRequest(BaseModel):
    title: str = Field(min_length=1, max_length=200)


class UrlAnalysisRequest(BaseModel):
    url: str = Field(min_length=1, max_length=2000)
    session_id: str | None = None
    source_name: str | None = Field(default=None, max_length=200)


# ---------- Application ----------

app = FastAPI(
    title="ClauseLens API",
    description=(
        "A domain-specific chatbot that explains Terms of Service "
        "and Privacy Policies in plain language."
    ),
    version="0.4.0",
)

cors_origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]
frontend_env = os.getenv("FRONTEND_URL", "").strip()
if frontend_env:
    cors_origins.append(frontend_env)

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins if cors_origins else ["*"],
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health_check():
    """Check backend and database availability without making an AI call."""
    return {
        "status": "healthy",
        "project": "ClauseLens",
        "gemini_configured": bool(os.getenv("GEMINI_API_KEY", "").strip()),
        "model": MODEL_NAME,
    }


# ---------- Device & User Isolation Helpers ----------


def get_current_user_id(
    x_user_id: str | None = Header(default=None, alias="X-User-ID"),
) -> str | None:
    """Extract and sanitize device/user ID from request headers."""
    if x_user_id:
        cleaned = x_user_id.strip()
        if cleaned:
            return cleaned[:100]
    return None


def verify_session_access(session_id: str, user_id: str | None) -> dict:
    """Ensure the session exists and belongs to the requesting user."""
    session = get_session(session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Chat session not found.")

    session_user_id = session.get("user_id")
    # If the session is owned by someone else, deny access
    if session_user_id and user_id and session_user_id != user_id:
        raise HTTPException(status_code=404, detail="Chat session not found.")
    if session_user_id and not user_id:
        raise HTTPException(status_code=404, detail="Chat session not found.")

    return session


# ---------- Session endpoints ----------

@app.get("/api/sessions")
def get_sessions(user_id: str | None = Depends(get_current_user_id)):
    """List saved conversations in the order most recently updated for this user."""
    if user_id:
        claim_legacy_sessions(user_id)

    result = []
    for session in list_sessions(user_id=user_id, limit=100):
        stored_title = (session.get("title") or "").strip()
        first_message = (session.get("first_user_message") or "").strip()
        source_name = (session.get("source_name") or "").strip()
        title = stored_title or first_message or source_name or "New Chat"
        if len(title) > 48:
            title = f"{title[:47].rstrip()}…"

        result.append(
            {
                "session_id": session["session_id"],
                "title": title,
                "source_name": source_name or None,
                "created_at": session["created_at"],
                "updated_at": session["updated_at"],
                "has_policy": bool((session.get("policy_text") or "").strip()),
                "risk_level": session.get("risk_level") or None,
            }
        )
    return result


@app.post("/api/sessions")
def create_new_session(
    request: SessionCreateRequest,
    user_id: str | None = Depends(get_current_user_id),
):
    """Create an empty saved conversation for the sidebar's New Chat button."""
    session_id = create_session(user_id=user_id)
    session = get_session(session_id)
    return {
        "session_id": session_id,
        "title": request.title.strip() or "New Chat",
        "source_name": None,
        "created_at": session["created_at"],
        "updated_at": session["updated_at"],
        "has_policy": False,
        "risk_level": None,
    }


@app.patch("/api/sessions/{session_id}")
def update_session(
    session_id: str,
    request: SessionUpdateRequest,
    user_id: str | None = Depends(get_current_user_id),
):
    """Rename a saved conversation."""
    verify_session_access(session_id, user_id)

    title = request.title.strip()
    if not rename_session(session_id, title):
        raise HTTPException(status_code=404, detail="Chat session not found.")

    return {"status": "updated", "session_id": session_id, "title": title}


@app.delete("/api/sessions/{session_id}")
def remove_session(
    session_id: str,
    user_id: str | None = Depends(get_current_user_id),
):
    """Delete a saved conversation and its dependent messages/feedback."""
    verify_session_access(session_id, user_id)

    if not delete_session(session_id):
        raise HTTPException(status_code=404, detail="Chat session not found.")
    return {"status": "deleted", "session_id": session_id}


# ---------- Policy analysis and chat ----------

@app.post("/api/analyze")
async def analyze_policy(
    request: PolicyAnalysisRequest,
    user_id: str | None = Depends(get_current_user_id),
):
    """Analyze a supplied Terms of Service or Privacy Policy document."""
    policy_text = request.policy_text.strip()

    if not policy_text:
        raise HTTPException(status_code=422, detail="Policy text cannot be empty.")

    session_id = request.session_id
    source_name = (request.source_name or "Pasted policy text").strip()

    if session_id:
        verify_session_access(session_id, user_id)
        update_session_policy(session_id, policy_text, source_name)
    else:
        session_id = create_session(
            policy_text=policy_text,
            source_name=source_name,
            user_id=user_id,
        )

    knowledge = load_knowledge_base()
    prompt = build_analysis_prompt(
        policy_text=policy_text,
        knowledge_base=knowledge,
        source_name=source_name,
    )

    started = perf_counter()
    analysis = await ask_gemini(prompt)
    latency_ms = int((perf_counter() - started) * 1000)

    add_message(
        session_id=session_id,
        role="user",
        content=f"Analyze policy document: {source_name}",
        latency_ms=None,
    )
    assistant_message_id = add_message(
        session_id=session_id,
        role="assistant",
        content=analysis,
        latency_ms=latency_ms,
    )

    # Extract and store risk level
    risk_level = extract_risk_level(analysis)
    update_session_risk_level(session_id, risk_level)

    return {
        "session_id": session_id,
        "source_name": source_name,
        "analysis": analysis,
        "message_id": assistant_message_id,
        "latency_ms": latency_ms,
        "model": MODEL_NAME,
        "risk_level": risk_level,
    }


@app.post("/api/analyze/url")
async def analyze_url(
    request: UrlAnalysisRequest,
    user_id: str | None = Depends(get_current_user_id),
):
    """Fetch a URL, extract its text, and analyze it as a policy document."""
    try:
        policy_text = await asyncio.to_thread(fetch_url_text, request.url.strip())
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))

    source_name = (request.source_name or request.url).strip()

    analysis_request = PolicyAnalysisRequest(
        policy_text=policy_text,
        session_id=request.session_id,
        source_name=source_name,
    )
    return await analyze_policy(analysis_request, user_id=user_id)


@app.post("/api/chat")
async def chat(
    request: ChatRequest,
    user_id: str | None = Depends(get_current_user_id),
):
    """Answer follow-up questions using the active policy and prior messages."""
    message = request.message.strip()
    if not message:
        raise HTTPException(status_code=422, detail="Message cannot be empty.")

    session = verify_session_access(request.session_id, user_id)

    policy_text = session.get("policy_text") or ""
    if not policy_text.strip():
        raise HTTPException(
            status_code=400,
            detail="Analyze or upload a policy before asking follow-up questions.",
        )

    previous_messages = get_history(request.session_id, limit=12)
    knowledge = load_knowledge_base()

    prompt = build_chat_prompt(
        policy_text=policy_text,
        knowledge_base=knowledge,
        history=previous_messages,
        user_message=message,
        source_name=session.get("source_name") or "Policy document",
    )

    started = perf_counter()
    answer = await ask_gemini(prompt)
    latency_ms = int((perf_counter() - started) * 1000)

    add_message(
        session_id=request.session_id,
        role="user",
        content=message,
    )
    assistant_message_id = add_message(
        session_id=request.session_id,
        role="assistant",
        content=answer,
        latency_ms=latency_ms,
    )

    return {
        "session_id": request.session_id,
        "answer": answer,
        "message_id": assistant_message_id,
        "latency_ms": latency_ms,
        "model": MODEL_NAME,
    }


@app.post("/api/chat/stream")
async def chat_stream(
    request: ChatRequest,
    user_id: str | None = Depends(get_current_user_id),
):
    """Stream follow-up answers token-by-token using Server-Sent Events."""
    message = request.message.strip()
    if not message:
        raise HTTPException(status_code=422, detail="Message cannot be empty.")

    session = verify_session_access(request.session_id, user_id)

    policy_text = session.get("policy_text") or ""
    if not policy_text.strip():
        raise HTTPException(
            status_code=400,
            detail="Analyze or upload a policy before asking follow-up questions.",
        )

    previous_messages = get_history(request.session_id, limit=12)
    knowledge = load_knowledge_base()

    prompt = build_chat_prompt(
        policy_text=policy_text,
        knowledge_base=knowledge,
        history=previous_messages,
        user_message=message,
        source_name=session.get("source_name") or "Policy document",
    )

    async def event_generator():
        started = perf_counter()
        full_text_parts: list[str] = []
        loop = asyncio.get_running_loop()
        queue: asyncio.Queue = asyncio.Queue()

        def _produce():
            try:
                client = get_gemini_client()
                response = client.models.generate_content_stream(
                    model=MODEL_NAME,
                    contents=prompt,
                    config=types.GenerateContentConfig(
                        system_instruction=SYSTEM_INSTRUCTION,
                        max_output_tokens=3500,
                    ),
                )
                for chunk in response:
                    text = chunk.text or ""
                    if text:
                        loop.call_soon_threadsafe(queue.put_nowait, text)
            except Exception as exc:
                loop.call_soon_threadsafe(queue.put_nowait, exc)
            finally:
                loop.call_soon_threadsafe(queue.put_nowait, None)

        loop.run_in_executor(None, _produce)

        try:
            while True:
                item = await asyncio.wait_for(queue.get(), timeout=GEMINI_TIMEOUT_SECONDS)
                if item is None:
                    break
                if isinstance(item, Exception):
                    yield f"data: {json.dumps({'error': str(item)})}\n\n"
                    return
                full_text_parts.append(item)
                yield f"data: {json.dumps({'chunk': item})}\n\n"
        except asyncio.TimeoutError:
            yield f"data: {json.dumps({'error': 'The AI request timed out. Please try again.'})}\n\n"
            return

        latency_ms = int((perf_counter() - started) * 1000)
        full_text = "".join(full_text_parts)

        if not full_text.strip():
            yield f"data: {json.dumps({'error': 'The AI returned an empty response.'})}\n\n"
            return

        add_message(session_id=request.session_id, role="user", content=message)
        msg_id = add_message(
            session_id=request.session_id,
            role="assistant",
            content=full_text,
            latency_ms=latency_ms,
        )

        yield f"data: {json.dumps({'done': True, 'message_id': msg_id, 'latency_ms': latency_ms, 'model': MODEL_NAME})}\n\n"

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


@app.get("/api/history/{session_id}")
def conversation_history(
    session_id: str,
    user_id: str | None = Depends(get_current_user_id),
):
    """Return the saved messages for one session."""
    session = verify_session_access(session_id, user_id)

    return {
        "session_id": session_id,
        "source_name": session.get("source_name"),
        "messages": get_history(session_id, limit=200),
    }


@app.post("/api/feedback")
def submit_feedback(
    request: FeedbackRequest,
    user_id: str | None = Depends(get_current_user_id),
):
    """Save a 1–5 rating for a chat session."""
    verify_session_access(request.session_id, user_id)

    feedback_id = save_feedback(
        session_id=request.session_id,
        rating=request.rating,
        comment=(request.comment or "").strip() or None,
    )
    return {"status": "saved", "feedback_id": feedback_id}


@app.post("/api/reset/{session_id}")
def reset_chat(
    session_id: str,
    user_id: str | None = Depends(get_current_user_id),
):
    """Clear a session's messages and its attached policy document."""
    verify_session_access(session_id, user_id)

    reset_session(session_id)
    return {"status": "reset", "session_id": session_id}
