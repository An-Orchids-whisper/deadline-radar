"""
pdf.py — pull the text out of a PDF so a circular can be dropped in, not pasted.

Text extraction only. A scanned notice has no text layer and needs OCR, which
this does not do; the API says so instead of returning an empty board.
"""
from __future__ import annotations

from io import BytesIO

from pypdf import PdfReader


class ScannedPdf(Exception):
    """The PDF has pages but no text layer, so it was scanned as an image."""


def text_from_pdf(data: bytes) -> str:
    reader = PdfReader(BytesIO(data))
    pages = []
    for page in reader.pages:
        try:
            pages.append(page.extract_text() or "")
        except Exception:
            pages.append("")
    text = "\n".join(pages).strip()
    if not text:
        raise ScannedPdf("No text layer found. A scanned PDF needs OCR, which is not built yet.")
    return text
