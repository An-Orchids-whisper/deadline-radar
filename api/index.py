"""
Vercel entry point.

Vercel's Python runtime imports `app` from this file. The real code lives in
backend/app so the same module runs under uvicorn locally and as a function
here; only the sys.path shim is deployment-specific.
"""
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / "backend"))

from app.main import app  # noqa: E402,F401
