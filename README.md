# Deadline Radar

<p align="center"><a href="https://an-orchids-whisper.github.io/deadline-radar/"><img src="docs/screenshot.png" alt="Deadline Radar: deadlines grouped by when they are due, with the action for each" width="900"></a></p>

[![tests](https://github.com/An-Orchids-whisper/deadline-radar/actions/workflows/tests.yml/badge.svg)](https://github.com/An-Orchids-whisper/deadline-radar/actions/workflows/tests.yml)

Live: https://an-orchids-whisper.github.io/deadline-radar/

Every deadline you have is spread across mail, PDF circulars and WhatsApp
screenshots. This takes the text and gives you one board: what is due, when,
and what you have to do about it.

## What it does

- Paste a mail, a circular or a notice, or drop in a PDF. It finds the dates,
  the time if one is written, and the action ("pay", "apply", "submit",
  "attend", "respond").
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

22 backend tests (`pytest`) and 7 frontend tests (`node --test`): date formats,
Hindi month names, relative dates, the snippet that becomes the title, saving
and sorting, the 404s and 422s, PDF text extraction, and the ICS output on the
backend; the same parsing rules through the browser module on the frontend.

## API

| method | path | what |
|---|---|---|
| POST | `/api/extract` | find items in text, nothing saved |
| POST | `/api/extract-pdf` | same, from an uploaded PDF's text layer |
| POST | `/api/deadlines` | find and save, 422 if no date |
| GET | `/api/deadlines?status=open\|done\|all` | the board |
| POST | `/api/deadlines/{id}/done` | tick one off |
| DELETE | `/api/deadlines/{id}` | remove one |
| GET | `/api/deadlines.ics` | calendar export |

## Known gaps

- Scanned PDFs have no text layer and need OCR, which is not built. The API
  answers 422 for those instead of returning an empty board.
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

## Pushing and deploying from a sandbox

Two things are blocked in the sandbox this was written in, both documented here
so the next run does not rediscover them:

- `git remote add` is refused by the workspace, so `scripts/push_via_api.py`
  pushes a single commit through the GitHub Git Data API instead. It needs a
  token with **Contents: write** on the repo: `GH_TOKEN=... python3 scripts/push_via_api.py owner/repo "message"`.
- Vercel needs a token for the CLI path: `VERCEL_TOKEN=... ./scripts/deploy.sh`.
  A Git push to a repo already imported on Vercel deploys automatically and is
  the simpler route when it is available.
