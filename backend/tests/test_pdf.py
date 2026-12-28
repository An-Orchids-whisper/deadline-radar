"""A hand-built one-page PDF keeps this test free of a PDF-writing dependency."""

from fastapi.testclient import TestClient

from tests.pdf_fixture import make_pdf

PDF = make_pdf(
    [
        "Hostel fee must be paid by 12 January 2027 at 5 pm.",
        "Registration closes on 20 January 2027.",
    ]
)


def test_pdf_text_becomes_items(tmp_path, monkeypatch):
    monkeypatch.setenv("DB_PATH", str(tmp_path / "t.db"))
    from app.main import app

    with TestClient(app) as client:
        res = client.post(
            "/api/extract-pdf",
            files={"file": ("fee.pdf", PDF, "application/pdf")},
        )
        body = res.json()
    assert res.status_code == 200
    assert body["count"] == 2
    assert [i["due"] for i in body["items"]] == ["2027-01-12", "2027-01-20"]
    assert body["items"][0]["action"] == "pay"


def test_a_file_that_is_not_a_pdf_is_rejected(tmp_path, monkeypatch):
    monkeypatch.setenv("DB_PATH", str(tmp_path / "t.db"))
    from app.main import app

    with TestClient(app) as client:
        res = client.post("/api/extract-pdf", files={"file": ("x.pdf", b"not a pdf", "application/pdf")})
    assert res.status_code == 400
