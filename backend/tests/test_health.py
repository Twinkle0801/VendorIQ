from fastapi.testclient import TestClient


def test_health_ok(client: TestClient) -> None:
    response = client.get("/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert "ai_configured" in body


def test_vendors_list_starts_empty(client: TestClient) -> None:
    response = client.get("/vendors")
    assert response.status_code == 200


def test_analysis_not_yet_implemented(client: TestClient) -> None:
    response = client.post("/analyze")
    assert response.status_code == 501
