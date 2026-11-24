"""Loads and validates the IP content file.

The file is re-read whenever it changes on disk, so copy edits show up on the
next request without restarting the server.
"""

import json
import os
from pathlib import Path

from pydantic import TypeAdapter

from .models import Ip

CONTENT_FILE = Path(os.environ.get("IP_CONTENT_FILE", Path(__file__).resolve().parents[1] / "content" / "ips.json"))

_adapter = TypeAdapter(list[Ip])
_cache: tuple[float, list[Ip]] | None = None


class ContentError(RuntimeError):
    pass


def parse_ips(raw: object) -> list[Ip]:
    ips = _adapter.validate_python(raw)
    houses = [ip.house for ip in ips]
    if len(set(houses)) != len(houses):
        raise ContentError(f"each house may have only one IP, got {houses}")
    return sorted(ips, key=lambda ip: ip.house)


def load_ips(path: Path = CONTENT_FILE) -> list[Ip]:
    global _cache
    mtime = path.stat().st_mtime
    if _cache is None or _cache[0] != mtime:
        with path.open(encoding="utf-8") as f:
            _cache = (mtime, parse_ips(json.load(f)))
    return _cache[1]
