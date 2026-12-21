import hashlib
import json
import sys
from pathlib import Path

import numpy as np
import pytest

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "backend"))

import research_inference
from app import app
from research_inference import ARTIFACT_DIR, FEATURES, MODEL_IDS, ResearchInference

LEGACY_PAYLOAD = json.loads(
    (ROOT / "backend/test_payload.json").read_text(encoding="utf-8")
)
SAMPLE = {name: LEGACY_PAYLOAD[name] for name in FEATURES}

# Frozen artifacts: delay minutes, decision threshold, model SHA-256.
FROZEN = {
    "model_a_baseline": (
        15,
        0.5082978151728585,
        "e34b116543be78bcd7b5205480622b09112e4d6177153c12fabf3c6c99cd823d",
    ),
    "model_a_severity_weighted": (
        15,
        0.476401507549395,
        "47b4d59f64a0b11a42347a2ea1a474d2a56089f4d2720c5f4a9f95e10ebf75be",
    ),
    "model_b_baseline": (
        45,
        0.5692213446631238,
        "7c55246ab644e86d303944311f2da0b790decbbbf80bf298ce9ed09814879373",
    ),
    "model_b_severity_weighted": (
        45,
        0.5618859922063052,
        "4d47f1faba2070e97da9e1c412bc10df33d3219d03e0d7dcaafa8b983e430e65",
    ),
}


class StubModel:
    """Returns a fixed probability, to test the threshold rule."""

    def __init__(self, probability):
        self.probability = probability

    def predict_proba(self, frame):
        return np.array([[1 - self.probability, self.probability]])


@pytest.fixture
def client():
    app.config["TESTING"] = True
    return app.test_client()


def post(client, features=SAMPLE, model="model_a_baseline"):
    return client.post(
        "/research/predict", json={"model": model, "features": features}
    )


def test_health_lists_all_models(client):
    response = client.get("/research/health")
    body = response.get_json()

    assert response.status_code == 200
    assert body["status"] == "ok"
    assert body["features"] == 34
    assert {
        item["id"]: (item["delay_threshold_minutes"], item["decision_threshold"])
        for item in body["models"]
    } == {name: frozen[:2] for name, frozen in FROZEN.items()}


def test_health_does_not_load_models(monkeypatch):
    monkeypatch.setattr(
        research_inference.joblib, "load", lambda path: pytest.fail("model loaded")
    )
    health = ResearchInference().health()
    assert not any(item["loaded"] for item in health["models"])


@pytest.mark.parametrize("model_id", MODEL_IDS)
def test_each_model_predicts_with_its_frozen_threshold(client, model_id):
    response = post(client, model=model_id)
    body = response.get_json()
    minutes, threshold, _ = FROZEN[model_id]

    assert response.status_code == 200
    assert body["model"] == model_id
    assert body["delay_threshold_minutes"] == minutes
    assert body["decision_threshold"] == threshold
    assert 0 <= body["delay_probability"] <= 1
    assert body["prediction"] == int(body["delay_probability"] >= threshold)
    assert body["unknown_categories"] == []


@pytest.mark.parametrize("model_id", MODEL_IDS)
def test_model_files_are_unchanged(model_id):
    data = (ARTIFACT_DIR / model_id / "model.joblib").read_bytes()
    assert hashlib.sha256(data).hexdigest() == FROZEN[model_id][2]


@pytest.mark.parametrize("model_id", MODEL_IDS)
def test_threshold_boundary(model_id):
    threshold = FROZEN[model_id][1]
    for probability, expected in (
        (threshold, 1),
        (np.nextafter(threshold, 0), 0),
    ):
        service = ResearchInference()
        service._models[model_id] = StubModel(probability)
        result = service.predict({"model": model_id, "features": SAMPLE})
        assert result["prediction"] == expected


def test_model_is_loaded_once(monkeypatch):
    calls = []
    real_load = research_inference.joblib.load
    monkeypatch.setattr(
        research_inference.joblib,
        "load",
        lambda path: calls.append(path) or real_load(path),
    )
    service = ResearchInference()
    for _ in range(2):
        service.predict({"model": "model_b_baseline", "features": SAMPLE})
    assert len(calls) == 1


def test_contract_matches_saved_manifest():
    manifest = json.loads((ARTIFACT_DIR / "run_manifest.json").read_text("utf-8"))
    assert list(FEATURES) == manifest["feature_contract"]["features"]
    assert len(FEATURES) == 34
    assert "ArrDelay" not in FEATURES


def test_encoding_uses_training_order_and_saved_vocabulary():
    vocabularies = json.loads(
        (ARTIFACT_DIR / "preprocessing.json").read_text("utf-8")
    )["categorical_vocabularies"]
    shuffled = dict(reversed(list(SAMPLE.items())))
    frame, unknown = ResearchInference().encode(shuffled)

    assert tuple(frame.columns) == FEATURES
    assert (frame.dtypes == np.float32).all()
    assert unknown == []
    for name in FEATURES:
        expected = (
            vocabularies[name].index(SAMPLE[name])
            if name in vocabularies
            else SAMPLE[name]
        )
        assert frame.loc[0, name] == expected


def test_unseen_category_is_encoded_as_unknown_and_reported(client):
    features = {**SAMPLE, "Origin": "ZZZ", "Route": "ZZZ_MDW"}
    frame, _ = ResearchInference().encode(features)
    response = post(client, features)

    assert frame.loc[0, "Origin"] == -1
    assert response.status_code == 200
    assert response.get_json()["unknown_categories"] == ["Origin", "Route"]


@pytest.mark.parametrize("name", FEATURES)
def test_missing_feature(client, name):
    response = post(client, {k: v for k, v in SAMPLE.items() if k != name})
    assert response.status_code == 400
    assert response.get_json()["missing"] == [name]


@pytest.mark.parametrize("name", ["ArrDelay", "Tail_Number"])
def test_feature_outside_contract_is_rejected(client, name):
    response = post(client, {**SAMPLE, name: 60})
    assert response.status_code == 400
    assert response.get_json()["extra"] == [name]


@pytest.mark.parametrize(
    "name, value",
    [
        ("Month", "4"),
        ("Month", None),
        ("Month", True),
        ("Month", float("nan")),
        ("Distance", 1e300),
        ("Distance", 10**400),
        ("Origin", 5),
        ("Origin", None),
        ("Origin", " "),
    ],
)
def test_invalid_feature_value(client, name, value):
    response = post(client, {**SAMPLE, name: value})
    assert response.status_code == 400
    assert name in response.get_json()["error"]


@pytest.mark.parametrize("model", [None, "unknown", 1, ["model_a_baseline"]])
def test_invalid_model(client, model):
    response = post(client, model=model)
    assert response.status_code == 400
    assert response.get_json()["available_models"] == list(MODEL_IDS)


@pytest.mark.parametrize(
    "body",
    [
        "not-json",
        "[]",
        '{"model": "model_a_baseline"}',
        '{"model": "model_a_baseline", "features": []}',
        '{"model": "model_a_baseline", "features": {}, "threshold": 0.1}',
    ],
)
def test_malformed_request(client, body):
    response = client.post(
        "/research/predict", data=body, content_type="application/json"
    )
    assert response.status_code == 400
    assert response.get_json()["error"]


def test_missing_artifacts_return_503_without_breaking_legacy_api(
    client, monkeypatch, tmp_path
):
    monkeypatch.setattr("app.RESEARCH", ResearchInference(tmp_path))
    assert client.get("/research/health").status_code == 503
    assert post(client).status_code == 503
    assert client.get("/health").status_code == 200
    assert client.post("/predict", json=LEGACY_PAYLOAD).status_code == 200


@pytest.mark.parametrize("path", ["/predict", "/research/predict", "/research/health"])
@pytest.mark.parametrize(
    "origin, allowed",
    [
        ("https://intizarhussainn14-byte.github.io", True),
        ("http://localhost:4200", True),
        ("https://example.com", False),
    ],
)
def test_cors(client, path, origin, allowed):
    method = "GET" if path.endswith("health") else "POST"
    response = client.options(
        path,
        headers={
            "Origin": origin,
            "Access-Control-Request-Method": method,
            "Access-Control-Request-Headers": "Content-Type",
        },
    )
    assert response.headers.get("Access-Control-Allow-Origin") == (
        origin if allowed else None
    )
