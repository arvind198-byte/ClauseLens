import sqlite3
import uuid
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path


PROJECT_ROOT = Path(__file__).resolve().parents[2]
DB_PATH = PROJECT_ROOT / "clauselens.db"


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


@contextmanager
def get_connection():
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(DB_PATH, timeout=10)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")

    try:
        yield connection
        connection.commit()
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()


def init_db():
    """Create required tables and add missing columns for older databases."""
    with get_connection() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS sessions (
                session_id TEXT PRIMARY KEY,
                user_id TEXT,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL,
                policy_text TEXT,
                source_name TEXT
            );

            CREATE TABLE IF NOT EXISTS messages (
                message_id TEXT PRIMARY KEY,
                session_id TEXT NOT NULL,
                role TEXT NOT NULL CHECK(role IN ('user', 'assistant')),
                content TEXT NOT NULL,
                latency_ms INTEGER,
                tokens_used INTEGER,
                created_at TEXT NOT NULL,
                FOREIGN KEY(session_id) REFERENCES sessions(session_id)
                    ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS feedback (
                feedback_id TEXT PRIMARY KEY,
                session_id TEXT NOT NULL,
                rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
                comment TEXT,
                created_at TEXT NOT NULL,
                FOREIGN KEY(session_id) REFERENCES sessions(session_id)
                    ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS test_results (
                test_id TEXT PRIMARY KEY,
                test_name TEXT NOT NULL,
                input_summary TEXT,
                expected_result TEXT,
                actual_result TEXT,
                passed INTEGER NOT NULL DEFAULT 0,
                latency_ms INTEGER,
                created_at TEXT NOT NULL
            );

            CREATE INDEX IF NOT EXISTS idx_messages_session_created
                ON messages(session_id, created_at);
            """
        )

        session_columns = {
            row["name"]
            for row in conn.execute("PRAGMA table_info(sessions)").fetchall()
        }

        if "user_id" not in session_columns:
            conn.execute("ALTER TABLE sessions ADD COLUMN user_id TEXT")

        conn.execute(
            "CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id)"
        )

        if "policy_text" not in session_columns:
            conn.execute("ALTER TABLE sessions ADD COLUMN policy_text TEXT")

        if "source_name" not in session_columns:
            conn.execute("ALTER TABLE sessions ADD COLUMN source_name TEXT")

        if "title" not in session_columns:
            conn.execute("ALTER TABLE sessions ADD COLUMN title TEXT")

        if "risk_level" not in session_columns:
            conn.execute("ALTER TABLE sessions ADD COLUMN risk_level TEXT")


def claim_legacy_sessions(user_id: str) -> None:
    """If no sessions have been claimed yet, assign existing legacy sessions to the first active user."""
    if not user_id:
        return
    with get_connection() as conn:
        row = conn.execute(
            "SELECT COUNT(*) AS cnt FROM sessions WHERE user_id IS NOT NULL"
        ).fetchone()
        if row and row["cnt"] == 0:
            conn.execute(
                "UPDATE sessions SET user_id = ? WHERE user_id IS NULL",
                (user_id,),
            )


def create_session(
    policy_text: str = "",
    source_name: str = "",
    user_id: str | None = None,
) -> str:
    session_id = str(uuid.uuid4())
    now = utc_now()

    with get_connection() as conn:
        conn.execute(
            """
            INSERT INTO sessions
                (session_id, user_id, created_at, updated_at, policy_text, source_name)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (session_id, user_id, now, now, policy_text, source_name),
        )

    return session_id


def get_session(session_id: str) -> dict | None:
    with get_connection() as conn:
        row = conn.execute(
            "SELECT * FROM sessions WHERE session_id = ?",
            (session_id,),
        ).fetchone()

    return dict(row) if row else None


def list_sessions(user_id: str | None = None, limit: int = 100) -> list[dict]:
    """Return recent sessions for a user with the first non-analysis user message, if any."""
    limit = max(1, min(int(limit), 500))

    query = """
        SELECT
            s.session_id,
            s.user_id,
            s.created_at,
            s.updated_at,
            s.policy_text,
            s.source_name,
            s.title,
            s.risk_level,
            (
                SELECT m.content
                FROM messages AS m
                WHERE m.session_id = s.session_id
                  AND m.role = 'user'
                  AND m.content NOT LIKE 'Analyze policy document:%'
                ORDER BY m.created_at ASC
                LIMIT 1
            ) AS first_user_message
        FROM sessions AS s
    """
    params = []
    if user_id:
        query += " WHERE s.user_id = ?"
        params.append(user_id)
    else:
        query += " WHERE s.user_id IS NULL"

    query += " ORDER BY s.updated_at DESC LIMIT ?"
    params.append(limit)

    with get_connection() as conn:
        rows = conn.execute(query, tuple(params)).fetchall()

    return [dict(row) for row in rows]


def delete_session(session_id: str) -> bool:
    """Delete a session; related messages and feedback are removed by cascade."""
    with get_connection() as conn:
        cursor = conn.execute(
            "DELETE FROM sessions WHERE session_id = ?",
            (session_id,),
        )
        return cursor.rowcount > 0


def update_session_policy(
    session_id: str,
    policy_text: str,
    source_name: str,
) -> None:
    with get_connection() as conn:
        conn.execute(
            """
            UPDATE sessions
            SET policy_text = ?, source_name = ?, updated_at = ?
            WHERE session_id = ?
            """,
            (policy_text, source_name, utc_now(), session_id),
        )


def rename_session(session_id: str, title: str) -> bool:
    """Update the display title for a session."""
    with get_connection() as conn:
        cursor = conn.execute(
            "UPDATE sessions SET title = ?, updated_at = ? WHERE session_id = ?",
            (title, utc_now(), session_id),
        )
        return cursor.rowcount > 0


def update_session_risk_level(session_id: str, risk_level: str) -> None:
    """Store the extracted risk level after policy analysis."""
    with get_connection() as conn:
        conn.execute(
            "UPDATE sessions SET risk_level = ?, updated_at = ? WHERE session_id = ?",
            (risk_level, utc_now(), session_id),
        )


def add_message(
    session_id: str,
    role: str,
    content: str,
    latency_ms: int | None = None,
    tokens_used: int | None = None,
) -> str:
    if role not in {"user", "assistant"}:
        raise ValueError("role must be 'user' or 'assistant'")

    message_id = str(uuid.uuid4())
    now = utc_now()

    with get_connection() as conn:
        conn.execute(
            """
            INSERT INTO messages
                (message_id, session_id, role, content, latency_ms,
                 tokens_used, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (
                message_id,
                session_id,
                role,
                content,
                latency_ms,
                tokens_used,
                now,
            ),
        )
        conn.execute(
            "UPDATE sessions SET updated_at = ? WHERE session_id = ?",
            (now, session_id),
        )

    return message_id


def get_history(session_id: str, limit: int = 200) -> list[dict]:
    limit = max(1, min(int(limit), 500))

    with get_connection() as conn:
        rows = conn.execute(
            """
            SELECT message_id, session_id, role, content,
                   latency_ms, tokens_used, created_at
            FROM messages
            WHERE session_id = ?
            ORDER BY created_at DESC
            LIMIT ?
            """,
            (session_id, limit),
        ).fetchall()

    return [dict(row) for row in reversed(rows)]


def reset_session(session_id: str) -> None:
    now = utc_now()

    with get_connection() as conn:
        conn.execute("DELETE FROM messages WHERE session_id = ?", (session_id,))
        conn.execute(
            """
            UPDATE sessions
            SET policy_text = NULL, source_name = NULL, updated_at = ?
            WHERE session_id = ?
            """,
            (now, session_id),
        )


def save_feedback(
    session_id: str,
    rating: int,
    comment: str | None = None,
) -> str:
    feedback_id = str(uuid.uuid4())

    with get_connection() as conn:
        conn.execute(
            """
            INSERT INTO feedback
                (feedback_id, session_id, rating, comment, created_at)
            VALUES (?, ?, ?, ?, ?)
            """,
            (feedback_id, session_id, rating, comment, utc_now()),
        )

    return feedback_id


# Initialize tables when the backend module imports.
init_db()
