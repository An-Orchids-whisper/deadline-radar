"""
extract.py — turn a pasted mail or notice into dated items.

No model, no network: dates and actions are found with patterns, because a
deadline tool that needs an API key is a deadline tool that stops working the
day the key runs out. A reference date is passed in so "Friday" and "tomorrow"
resolve against the mail's own date instead of today.
"""
from __future__ import annotations

import re
from dataclasses import dataclass, asdict
from datetime import date, datetime, timedelta

MONTHS = {
    "jan": 1, "january": 1, "जनवरी": 1,
    "feb": 2, "february": 2, "फरवरी": 2,
    "mar": 3, "march": 3, "मार्च": 3,
    "apr": 4, "april": 4, "अप्रैल": 4,
    "may": 5, "मई": 5,
    "jun": 6, "june": 6, "जून": 6,
    "jul": 7, "july": 7, "जुलाई": 7,
    "aug": 8, "august": 8, "अगस्त": 8,
    "sep": 9, "sept": 9, "september": 9, "सितंबर": 9,
    "oct": 10, "october": 10, "अक्टूबर": 10,
    "nov": 11, "november": 11, "नवंबर": 11,
    "dec": 12, "december": 12, "दिसंबर": 12,
}
WEEKDAYS = {
    "monday": 0, "mon": 0, "सोमवार": 0,
    "tuesday": 1, "tue": 1, "tues": 1, "मंगलवार": 1,
    "wednesday": 2, "wed": 2, "बुधवार": 2,
    "thursday": 3, "thu": 3, "thur": 3, "thurs": 3, "गुरुवार": 3,
    "friday": 4, "fri": 4, "शुक्रवार": 4,
    "saturday": 5, "sat": 5, "शनिवार": 5,
    "sunday": 6, "sun": 6, "रविवार": 6,
}

# Verbs that mean "you have to do something by that date". Order matters: the
# first hit becomes the action label shown on the board.
ACTIONS = [
    ("pay", r"\b(pay|payment|remit|deposit|fee|भुगतान|शुल्क|जमा)\b"),
    ("apply", r"\b(apply|application|register|registration|enrol|आवेदन|रजिस्टर)\b"),
    ("submit", r"\b(submit|upload|send|share|fill|complete|जमा कर|भेज)\b"),
    ("attend", r"\b(attend|report to|join|interview|session|उपस्थित|सत्र)\b"),
    ("respond", r"\b(reply|respond|confirm|acknowledge|जवाब|पुष्टि)\b"),
]

DATE_PATTERNS = [
    # 2027-01-12
    (re.compile(r"\b(\d{4})-(\d{2})-(\d{2})\b"), "ymd", 0.95),
    # 12/01/2027 or 12-01-2027 (day first, the Indian convention)
    (re.compile(r"\b(\d{1,2})[/-](\d{1,2})[/-](\d{4})\b"), "dmy", 0.95),
    # 12 Jan 2027 / 12th January 2027 / 12 जनवरी 2027
    (re.compile(r"\b(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z\u0900-\u097F]+)\.?,?\s+(\d{4})\b"), "d_month_y", 0.95),
    # Jan 12, 2027 / January 12 2027
    (re.compile(r"\b([A-Za-z\u0900-\u097F]+)\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})\b"), "month_d_y", 0.95),
    # 12 Jan (year from the reference date, rolled forward if it already passed)
    (re.compile(r"\b(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z\u0900-\u097F]+)\b(?!\s+\d{4})"), "d_month", 0.7),
]

TIME_RE = re.compile(r"\b(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)\b|\b([01]?\d|2[0-3]):([0-5]\d)\b", re.I)
RELATIVE_RE = re.compile(r"\b(today|tomorrow|day after tomorrow|in\s+(\d{1,2})\s+days?)\b|(आज|कल|परसों)", re.I)


@dataclass
class Item:
    title: str
    due: str                 # ISO date, or "" when only a weekday was given
    due_time: str            # "17:00" or ""
    action: str
    confidence: float
    snippet: str

    def to_dict(self) -> dict:
        return asdict(self)


def _month(name: str) -> int | None:
    return MONTHS.get(name.strip().lower().rstrip("."))


def _resolve_day_first_year(d: int, m: int, ref: date) -> date | None:
    """A date written without a year is for the next time it comes round."""
    for year in (ref.year, ref.year + 1):
        try:
            candidate = date(year, m, d)
        except ValueError:
            continue
        if candidate >= ref - timedelta(days=1):
            return candidate
    return None


def _parse_time(text: str) -> str:
    m = TIME_RE.search(text)
    if not m:
        return ""
    if m.group(1):
        hour = int(m.group(1)) % 12
        minute = int(m.group(2) or 0)
        if m.group(3).lower().startswith("p"):
            hour += 12
        return f"{hour:02d}:{minute:02d}"
    return f"{int(m.group(4)):02d}:{int(m.group(5)):02d}"


def _parse_weekday(text: str, ref: date) -> date | None:
    for word, index in WEEKDAYS.items():
        if re.search(rf"\b{word}\b", text, re.I):
            delta = (index - ref.weekday()) % 7
            return ref + timedelta(days=delta or 7)
    return None


def _sentence_around(text: str, start: int, end: int) -> str:
    left = max(text.rfind(".", 0, start), text.rfind("।", 0, start), text.rfind("\n", 0, start))
    right_candidates = [i for i in (text.find(".", end), text.find("।", end), text.find("\n", end)) if i != -1]
    right = min(right_candidates) if right_candidates else len(text)
    snippet = text[left + 1:right].strip()
    return re.sub(r"\s+", " ", snippet)[:240]


def _action_for(snippet: str) -> str:
    lowered = snippet.lower()
    for label, pattern in ACTIONS:
        if re.search(pattern, lowered, re.I):
            return label
    return "other"


def _title_for(snippet: str, date_text: str = "") -> str:
    """The clause that carries the date, not the first clause.

    "Dear student, the fee must be paid by 12 January 2027" starts with a
    salutation; the useful part is the clause with the date in it.
    """
    clauses = [c.strip() for c in re.split(r"[,;—–]|\s-\s", snippet) if c.strip()]
    chosen = next((c for c in clauses if date_text and date_text in c), None) or (clauses[0] if clauses else snippet)
    head = re.sub(r"^(please|kindly|request(ed)? to|dear[^,]*)\s+", "", chosen, flags=re.I).strip()
    text = head or snippet
    return (text[:1].upper() + text[1:])[:120]


def extract_items(text: str, reference: date | None = None) -> list[Item]:
    if not text or not text.strip():
        return []
    ref = reference or date.today()
    items: list[Item] = []
    seen: set[tuple[str, str]] = set()

    for pattern, kind, confidence in DATE_PATTERNS:
        for match in pattern.finditer(text):
            parsed: date | None = None
            try:
                if kind == "ymd":
                    parsed = date(int(match.group(1)), int(match.group(2)), int(match.group(3)))
                elif kind == "dmy":
                    parsed = date(int(match.group(3)), int(match.group(2)), int(match.group(1)))
                elif kind == "d_month_y":
                    month = _month(match.group(2))
                    parsed = date(int(match.group(3)), month, int(match.group(1))) if month else None
                elif kind == "month_d_y":
                    month = _month(match.group(1))
                    parsed = date(int(match.group(3)), month, int(match.group(2))) if month else None
                elif kind == "d_month":
                    month = _month(match.group(2))
                    if month:
                        parsed = _resolve_day_first_year(int(match.group(1)), month, ref)
            except ValueError:
                parsed = None
            if not parsed:
                continue

            snippet = _sentence_around(text, match.start(), match.end())
            key = (parsed.isoformat(), snippet[:60])
            if key in seen:
                continue
            seen.add(key)
            items.append(
                Item(
                    title=_title_for(snippet, match.group(0)),
                    due=parsed.isoformat(),
                    due_time=_parse_time(snippet),
                    action=_action_for(snippet),
                    confidence=confidence,
                    snippet=snippet,
                )
            )

    if not items:
        # No explicit date: a weekday or a relative word is still a deadline.
        for match in RELATIVE_RE.finditer(text):
            word = (match.group(1) or match.group(3) or "").lower()
            if word in ("today", "आज"):
                parsed = ref
            elif word in ("tomorrow", "कल"):
                parsed = ref + timedelta(days=1)
            elif word == "day after tomorrow" or word == "परसों":
                parsed = ref + timedelta(days=2)
            elif match.group(2):
                parsed = ref + timedelta(days=int(match.group(2)))
            else:
                parsed = _parse_weekday(match.group(0), ref)
            if not parsed:
                continue
            snippet = _sentence_around(text, match.start(), match.end())
            items.append(
                Item(
                    title=_title_for(snippet, match.group(0)),
                    due=parsed.isoformat(),
                    due_time=_parse_time(snippet),
                    action=_action_for(snippet),
                    confidence=0.55,
                    snippet=snippet,
                )
            )
        if items:
            return items
        # A weekday with no date ("the session on Friday") still has a due date.
        for word, index in WEEKDAYS.items():
            match = re.search(rf"\b{word}\b", text, re.I)
            if not match:
                continue
            parsed = _parse_weekday(match.group(0), ref)
            snippet = _sentence_around(text, match.start(), match.end())
            items.append(
                Item(
                    title=_title_for(snippet, match.group(0)),
                    due=parsed.isoformat(),
                    due_time=_parse_time(snippet),
                    action=_action_for(snippet),
                    confidence=0.55,
                    snippet=snippet,
                )
            )
            break
        return items

    # A weekday mention next to a date ("Friday, 12 Jan") should not add a second item.
    return items
