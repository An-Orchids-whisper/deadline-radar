import os
import tempfile

import pytest
from fastapi.testclient import TestClient


@pytest.fixture()
def client(monkeypatch):
    fd, path = tempfile.mkstemp(suffix=".db")
    os.close(fd)
    monkeypatch.setenv("DB_PATH", path)
    from app.main import app

    with TestClient(app) as c:
        yield c
    os.unlink(path)


MAIL = (
    "Dear student, the semester fee must be paid by 12 January 2027 at 5 pm. "
    "Hostel registration closes on 20 January 2027. Ignore if already done."
)


def test_health(client):
    assert client.get("/api/health").json() == {"status": "ok"}


def test_extract_returns_items_without_saving(client):
    res = client.post("/api/extract", json={"text": MAIL, "reference_date": "2026-12-28"})
    body = res.json()
    assert res.status_code == 200
    assert body["count"] == 2
    assert body["items"][0]["due"] == "2027-01-12"
    assert client.get("/api/deadlines").json()["count"] == 0


def test_save_then_list_is_sorted_by_due(client):
    res = client.post("/api/deadlines", json={"text": MAIL, "source": "fee mail", "reference_date": "2026-12-28"})
    assert res.status_code == 201
    items = client.get("/api/deadlines").json()["items"]
    assert [i["due"] for i in items] == ["2027-01-12", "2027-01-20"]
    assert items[0]["source"] == "fee mail"
    assert isinstance(items[0]["days_left"], int)


def test_save_rejects_text_without_a_date(client):
    res = client.post("/api/deadlines", json={"text": "Thanks, noted."})
    assert res.status_code == 422


def test_done_and_delete(client):
    saved = client.post("/api/deadlines", json={"text": MAIL, "reference_date": "2026-12-28"}).json()
    item_id = saved["items"][0]["id"]
    assert client.post(f"/api/deadlines/{item_id}/done").json()["done"] == 1
    assert client.get("/api/deadlines").json()["count"] == 1
    assert client.delete(f"/api/deadlines/{item_id}").status_code == 204
    assert client.delete("/api/deadlines/999").status_code == 404


def test_ics_export(client):
    client.post("/api/deadlines", json={"text": MAIL, "reference_date": "2026-12-28"})
    res = client.get("/api/deadlines.ics")
    assert res.status_code == 200
    assert res.text.startswith("BEGIN:VCALENDAR")
    assert "DTSTART:20270112T170000" in res.text
    assert res.text.count("BEGIN:VEVENT") == 2


def test_bad_status_is_rejected(client):
    assert client.get("/api/deadlines?status=nope").status_code == 400
