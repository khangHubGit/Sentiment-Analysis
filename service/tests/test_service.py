"""Runs against the classical thesis models; PhoBERT is covered when its weights are present."""
import os

import pytest
from fastapi.testclient import TestClient

os.environ.setdefault("SERVICE_KEY", "test-key")
os.environ.setdefault("PRELOAD_MODELS", "")

from app.main import app  # noqa: E402
from app.preprocess import clean  # noqa: E402

client = TestClient(app)
H = {"X-Service-Key": "test-key"}


def test_clean_matches_thesis_style():
    out = clean("Giao hàngggg nhanh quá!!! sp ok 👍 http://x.vn")
    assert "http" not in out and "!" not in out
    assert out == out.lower()


def test_rejects_missing_key():
    r = client.post("/v1/predict", json={"texts": ["tốt"], "models": ["logreg-imb-v1"]})
    assert r.status_code == 401


def test_rejects_unknown_model_and_too_many_texts():
    assert client.post("/v1/predict", headers=H, json={"texts": ["a"], "models": ["nope"]}).status_code == 422
    assert client.post("/v1/predict", headers=H, json={"texts": ["a"] * 101, "models": ["logreg-imb-v1"]}).status_code == 422


def test_production_and_shadow_outputs():
    texts = ["Giao hàng nhanh, sản phẩm rất tốt", "Hàng lỗi, thất vọng quá", "Tạm được"]
    r = client.post("/v1/predict", headers=H, json={"texts": texts, "models": ["logreg-imb-v1", "linearsvc-imb-v1"]})
    assert r.status_code == 200, r.text
    body = r.json()
    assert [o["model"] for o in body["outputs"]] == ["logreg-imb-v1", "linearsvc-imb-v1"]
    lr = body["outputs"][0]
    assert lr["labels"][0] == "pos" and lr["labels"][1] == "neg"
    for p in lr["probs"]:
        assert abs(sum(p) - 1) < 1e-3


@pytest.mark.skipif(not any(os.scandir(os.environ.get("ARTIFACTS_DIR", "/nonexistent"))) if os.path.isdir(os.environ.get("ARTIFACTS_DIR", "/nonexistent")) else True, reason="no artifacts")
def test_health_lists_models():
    body = client.get("/health").json()
    assert "phobert-imb-v1" in body["known_models"]
