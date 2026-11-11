import os
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_health_endpoint_is_public():
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"


def test_governance_always_requires_human_approval():
    res = client.post(
        "/governance/evaluate-proposal",
        json={
            "title": "Adjust vault allocation ratio",
            "description": "Move 5% between Brinks and BullionVault",
            "affects_reserves": True,
            "affects_compliance": False,
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert body["requires_human_approval"] is True


def test_fraud_scoring_flags_large_amounts():
    res = client.post(
        "/fraud/score-transaction",
        json={
            "user_id": "usr_test",
            "asset": "GOLD",
            "amount": 60000,
            "transactions_last_24h": 5,
            "is_new_recipient": False,
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert body["risk_score"] >= 0.35
    assert "Amount exceeds typical threshold" in " ".join(body["reasons"])


def test_internal_token_auth_when_configured():
    os.environ["AI_INTERNAL_TOKEN"] = "secret-internal-ai-key-42"
    try:
        # Request without header should fail 401
        res = client.post(
            "/fraud/score-transaction",
            json={
                "user_id": "usr_test",
                "asset": "GOLD",
                "amount": 1000,
                "transactions_last_24h": 0,
                "is_new_recipient": False,
            },
        )
        assert res.status_code == 401
        assert "Unauthorized" in res.json()["error"]

        # Request with valid header should succeed 200
        res_ok = client.post(
            "/fraud/score-transaction",
            headers={"X-Internal-Token": "secret-internal-ai-key-42"},
            json={
                "user_id": "usr_test",
                "asset": "GOLD",
                "amount": 1000,
                "transactions_last_24h": 0,
                "is_new_recipient": False,
            },
        )
        assert res_ok.status_code == 200
    finally:
        del os.environ["AI_INTERNAL_TOKEN"]
