"""Vercel entry point: the same FastAPI app as server/, API routes only.

Vercel serves the built page (web/dist) itself and rewrites /api/* here.
"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "server"))

from app.main import create_app  # noqa: E402

app = create_app(web_dist=None)
