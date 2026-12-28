# Deadline Radar

Every deadline you have is spread across mail, PDF circulars and WhatsApp
screenshots. This takes the text and gives you one board: what is due, when,
and what you have to do about it.

Status: backend done and tested (20 tests). Frontend and deploy in progress.

## What it does

- Paste a mail, a circular or a notice. It finds the dates, the time if one is
  written, and the action ("pay", "apply", "submit", "attend", "respond").
- Saves them to a board sorted by what is due first, with days left.
- Exports the open items as an `.ics` file with a one-day-before reminder, so
  they land in the phone calendar.
- Understands `12/01/2027`, `12 January 2027`, `Jan 12, 2027`, `12 जनवरी 2027`,
  "tomorrow", "in 3 days" and a bare weekday. A date with no year is read as
  the next time that date comes round.

## Why no model

A deadline tool that needs an API key stops working the day the key runs out.
The date and action extraction is patterns over the text, so it runs in
microseconds, works offline, and every result can be traced to the sentence it
came from (each item carries that snippet).

## Run it

```bash
cd backend
python3 -m venv .venv && .venv/bin/pip install -r requirements-dev.txt
.venv/bin/python -m uvicorn app.main:app --reload --port 8000
```

```bash
curl -s localhost:8000/api/extract -H 'content-type: application/json' \
  -d '{"text":"Semester fee must be paid by 12 January 2027 at 5 pm.","reference_date":"2026-12-28"}'
```

## Tests

```bash
cd backend && .venv/bin/python -m pytest -q
```

20 tests: date formats, Hindi month names, relative dates, the snippet that
becomes the title, saving and sorting, the 404s and 422s, and the ICS output.

## API

| method | path | what |
|---|---|---|
| POST | `/api/extract` | find items in text, nothing saved |
| POST | `/api/deadlines` | find and save, 422 if no date |
| GET | `/api/deadlines?status=open\|done\|all` | the board |
| POST | `/api/deadlines/{id}/done` | tick one off |
| DELETE | `/api/deadlines/{id}` | remove one |
| GET | `/api/deadlines.ics` | calendar export |

## Known gaps

- PDFs are not parsed yet; paste the text. PDF text extraction is the next step.
- One mail with two dates makes two items, which is right for a fee mail but
  noisy for a long newsletter.
- No reminders of its own; the ICS file carries the alarm.

## Deploy (Vercel)

`api/index.py` is the function entry point and imports the same FastAPI app the
local server runs; `vercel.json` builds the frontend from `frontend/` and sends
`/api/*` to the function. Vercel's filesystem is read-only except `/tmp`, so on
that host the board lives in the browser and the SQLite store is only used when
you self-host. Set `DB_PATH=/tmp/deadlines.db` if you want the save endpoints to
work there at all, and expect them to be wiped between cold starts.
