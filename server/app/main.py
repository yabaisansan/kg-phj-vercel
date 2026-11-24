"""FastAPI app: the IP content API, plus the built landing page in production.

Development:  uvicorn app.main:app --reload   (Vite proxies /api here)
Production:   build the web app first (web/dist), then run the same command;
              the page and its images are served from this one process.
"""

import os
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.staticfiles import StaticFiles

from .content import load_ips
from .models import Ip

WEB_DIST = Path(os.environ.get("WEB_DIST", Path(__file__).resolve().parents[2] / "web" / "dist"))

# Vite fingerprints everything under /assets, so it can be cached forever.
# Images under /img keep their names, so they get a shorter lifetime.
CACHE_RULES = (
    ("/assets/", "public, max-age=31536000, immutable"),
    ("/img/", "public, max-age=604800"),
    ("/api/", "no-cache"),
)


def create_app(web_dist: Path | None = WEB_DIST) -> FastAPI:
    app = FastAPI(title="IP landing API", docs_url="/api/docs", openapi_url="/api/openapi.json", redoc_url=None)

    @app.middleware("http")
    async def cache_headers(request: Request, call_next):
        response = await call_next(request)
        for prefix, value in CACHE_RULES:
            if request.url.path.startswith(prefix):
                response.headers.setdefault("Cache-Control", value)
                break
        else:
            # the page itself: always revalidate so a new build is picked up
            response.headers.setdefault("Cache-Control", "no-cache")
        return response

    @app.get("/api/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    @app.get("/api/ips", response_model=list[Ip], response_model_by_alias=True)
    def list_ips() -> list[Ip]:
        return load_ips()

    if web_dist is not None and web_dist.is_dir():
        app.mount("/", StaticFiles(directory=web_dist, html=True), name="web")

    return app


app = create_app()
