import json

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.content import CONTENT_FILE, ContentError, parse_ips
from app.main import create_app


@pytest.fixture
def client(tmp_path):
    dist = tmp_path / "dist"
    (dist / "img").mkdir(parents=True)
    (dist / "index.html").write_text("<!doctype html><title>t</title>", encoding="utf-8")
    (dist / "img" / "x.webp").write_bytes(b"RIFF")
    return TestClient(create_app(dist))


def test_health(client):
    assert client.get("/api/health").json() == {"status": "ok"}


def test_ips_are_ordered_by_house_and_camel_cased(client):
    res = client.get("/api/ips")
    assert res.status_code == 200
    ips = res.json()
    assert [ip["house"] for ip in ips] == ["a", "b", "c"]
    assert [ip["name"] for ip in ips] == ["Cocobi", "Bebe Bana", "Doracura"]
    assert "logoScale" in ips[0] and "logo_scale" not in ips[0]
    assert ips[0]["backdrop"]["artEdge"] == pytest.approx(0.4125)


def test_disabled_links_have_no_href(client):
    ips = {ip["house"]: ip for ip in client.get("/api/ips").json()}
    assert [bool(l["href"]) for l in ips["a"]["links"]] == [True, True, True]
    assert [bool(l["href"]) for l in ips["b"]["links"]] == [True, False, False]
    assert [bool(l["href"]) for l in ips["c"]["links"]] == [True, False, False]


def test_cache_headers(client):
    assert client.get("/api/ips").headers["cache-control"] == "no-cache"
    assert "max-age=604800" in client.get("/img/x.webp").headers["cache-control"]


def test_serves_the_page(client):
    res = client.get("/")
    assert res.status_code == 200 and "<title>t</title>" in res.text


def test_content_file_is_valid():
    with CONTENT_FILE.open(encoding="utf-8") as f:
        assert len(parse_ips(json.load(f))) == 3


def test_rejects_duplicate_houses():
    with CONTENT_FILE.open(encoding="utf-8") as f:
        raw = json.load(f)
    raw[1]["house"] = "a"
    with pytest.raises(ContentError):
        parse_ips(raw)


def test_rejects_non_https_links():
    with CONTENT_FILE.open(encoding="utf-8") as f:
        raw = json.load(f)
    raw[0]["links"][0]["href"] = "http://example.com"
    with pytest.raises(ValidationError):
        parse_ips(raw)
