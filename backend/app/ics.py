"""ics.py — export the board as a calendar file, so a deadline can live in the phone."""
from __future__ import annotations

from datetime import date, datetime, timedelta


def _stamp(d: date, t: str) -> str:
    hour, minute = (int(x) for x in (t or "09:00").split(":"))
    return datetime(d.year, d.month, d.day, hour, minute).strftime("%Y%m%dT%H%M%S")


def to_ics(items: list[dict], calendar_name: str = "Deadline Radar") -> str:
    lines = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//Deadline Radar//EN",
        f"X-WR-CALNAME:{calendar_name}",
    ]
    for item in items:
        try:
            due = date.fromisoformat(item["due"])
        except (KeyError, ValueError):
            continue
        start = _stamp(due, item.get("due_time", ""))
        end = (datetime.strptime(start, "%Y%m%dT%H%M%S") + timedelta(minutes=30)).strftime("%Y%m%dT%H%M%S")
        title = (item.get("title") or "Deadline").replace("\n", " ")[:120]
        lines += [
            "BEGIN:VEVENT",
            f"UID:deadline-{item.get('id', start)}@deadline-radar",
            f"DTSTAMP:{datetime.utcnow().strftime('%Y%m%dT%H%M%SZ')}",
            f"DTSTART:{start}",
            f"DTEND:{end}",
            f"SUMMARY:{title}",
            f"DESCRIPTION:{(item.get('snippet') or '').replace(chr(10), ' ')[:400]}",
            "BEGIN:VALARM",
            "TRIGGER:-P1D",
            "ACTION:DISPLAY",
            "DESCRIPTION:Due tomorrow",
            "END:VALARM",
            "END:VEVENT",
        ]
    lines.append("END:VCALENDAR")
    return "\r\n".join(lines) + "\r\n"
