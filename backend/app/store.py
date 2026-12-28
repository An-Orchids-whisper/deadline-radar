"""
store.py — SQLite, one file, no server to run.

A deadline list is small and personal; a file is enough and it survives a
restart. DB_PATH is read at call time so tests get their own file.
"""
from __future__ import annotations

import os
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone

SCHEMA = """
CREATE TABLE IF NOT EXISTS deadlines (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    due TEXT NOT NULL,
    due_time TEXT NOT NULL DEFAULT '',
    action TEXT NOT NULL DEFAULT 'other',
    source TEXT NOT NULL DEFAULT '',
    snippet TEXT NOT NULL DEFAULT '',
    done INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
);
"""


def db_path() -> str:
    return os.environ.get("DB_PATH", os.path.join(os.path.dirname(__file__), "..", "deadlines.db"))


@contextmanager
def connect():
    conn = sqlite3.connect(db_path())
    conn.row_factory = sqlite3.Row
    try:
        conn.execute(SCHEMA)
        yield conn
        conn.commit()
    finally:
        conn.close()


def get_one(conn, item_id: int) -> dict:
    row = conn.execute("SELECT * FROM deadlines WHERE id = ?", (item_id,)).fetchone()
    return dict(row) if row else {}


def add_items(items: list[dict], source: str = "") -> list[dict]:
    created = datetime.now(timezone.utc).isoformat(timespec="seconds")
    saved = []
    with connect() as conn:
        for item in items:
            cur = conn.execute(
                "INSERT INTO deadlines (title, due, due_time, action, source, snippet, created_at)"
                " VALUES (?, ?, ?, ?, ?, ?, ?)",
                (
                    item["title"],
                    item["due"],
                    item.get("due_time", ""),
                    item.get("action", "other"),
                    source,
                    item.get("snippet", ""),
                    created,
                ),
            )
            saved.append(get_one(conn, cur.lastrowid))
    return saved


def list_items(status: str = "open") -> list[dict]:
    query = "SELECT * FROM deadlines"
    if status == "open":
        query += " WHERE done = 0"
    elif status == "done":
        query += " WHERE done = 1"
    query += " ORDER BY due ASC, due_time ASC, id ASC"
    with connect() as conn:
        return [dict(r) for r in conn.execute(query).fetchall()]


def mark_done(item_id: int, done: bool = True) -> dict | None:
    with connect() as conn:
        conn.execute("UPDATE deadlines SET done = ? WHERE id = ?", (1 if done else 0, item_id))
        return get_one(conn, item_id) or None


def delete(item_id: int) -> bool:
    with connect() as conn:
        cur = conn.execute("DELETE FROM deadlines WHERE id = ?", (item_id,))
        return cur.rowcount > 0
