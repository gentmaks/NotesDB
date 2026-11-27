"""Checks for the dependency-free development upload page."""

from starlette.testclient import TestClient


def test_development_page_and_script_are_served(client: TestClient) -> None:
    page = client.get("/")
    script = client.get("/ui/app.js")

    assert page.status_code == 200
    assert "<title>NotesDB development upload</title>" in page.text
    assert '<script type="module" src="/ui/app.js"></script>' in page.text
    assert script.status_code == 200
    assert "uploadForm" in script.text
