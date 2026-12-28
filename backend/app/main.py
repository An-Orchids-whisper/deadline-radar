"""
main.py — the HTTP surface.

Two ways in: paste text and read what was found (extract), or paste text and
keep it (deadlines). Everything else is the board.
"""
from __future__ import annotations

import os
from datetime import date

from fastapi import FastAPI, File, HTTPException, Response, UploadFile
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from . import store
from .extract import extract_items
from .ics import to_ics
from .pdf import ScannedPdf, text_from_pdf

app = FastAPI(title="Deadline Radar", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class ExtractRequest(BaseModel):
    text: str = Field(min_length=1, max_length=200_000)
    reference_date: date | None = None


class SaveRequest(ExtractRequest):
    source: str = Field(default="", max_length=200)


@app.get("/api/health")
def health() -> dict:
    return {"status": "ok"}


@app.post("/api/extract")
def extract(req: ExtractRequest) -> dict:
    items = extract_items(req.text, req.reference_date)
    return {"count": len(items), "items": [i.to_dict() for i in items]}


@app.post("/api/extract-pdf")
async def extract_pdf(file: UploadFile = File(...)) -> dict:
    data = await file.read()
    if len(data) > 8 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="PDF is larger than 8 MB")
    try:
        text = text_from_pdf(data)
    except ScannedPdf as err:
        raise HTTPException(status_code=422, detail=str(err))
    except Exception as err:
        raise HTTPException(status_code=400, detail=f"Could not read that PDF: {err}")
    items = extract_items(text)
    return {"count": len(items), "items": [i.to_dict() for i in items], "chars": len(text)}


@app.post("/api/deadlines", status_code=201)
def save(req: SaveRequest) -> dict:
    items = [i.to_dict() for i in extract_items(req.text, req.reference_date)]
    if not items:
        raise HTTPException(status_code=422, detail="No date found in that text.")
    saved = store.add_items(items, source=req.source)
    return {"count": len(saved), "items": saved}


@app.get("/api/deadlines")
def list_deadlines(status: str = "open") -> dict:
    if status not in ("open", "done", "all"):
        raise HTTPException(status_code=400, detail="status must be open, done or all")
    items = store.list_items(status)
    today = date.today()
    for item in items:
        try:
            item["days_left"] = (date.fromisoformat(item["due"]) - today).days
        except ValueError:
            item["days_left"] = None
    return {"count": len(items), "items": items}


@app.post("/api/deadlines/{item_id}/done")
def mark_done(item_id: int, done: bool = True) -> dict:
    item = store.mark_done(item_id, done)
    if not item:
        raise HTTPException(status_code=404, detail="No such deadline")
    return item


@app.delete("/api/deadlines/{item_id}", status_code=204)
def remove(item_id: int) -> Response:
    if not store.delete(item_id):
        raise HTTPException(status_code=404, detail="No such deadline")
    return Response(status_code=204)


@app.get("/api/deadlines.ics")
def calendar() -> Response:
    items = store.list_items("open")
    return Response(
        content=to_ics(items),
        media_type="text/calendar",
        headers={"Content-Disposition": 'attachment; filename="deadline-radar.ics"'},
    )

# Serve the built frontend when it sits next to the backend (the Docker image and
# the Hugging Face Space both do). Locally the Vite dev server handles this, so a
# missing dist is not an error.
DIST = os.environ.get("FRONTEND_DIST") or os.path.join(
    os.path.dirname(__file__), "..", "..", "frontend", "dist"
)
if os.path.isdir(DIST):
    app.mount("/", StaticFiles(directory=DIST, html=True), name="static")
