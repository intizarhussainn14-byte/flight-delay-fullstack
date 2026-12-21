"""Inference for the four trained research models.

Uses only saved artifacts: the training-time vocabularies in preprocessing.json
and the frozen validation thresholds. Nothing is fitted here.
"""

import hashlib
import json
import math
from pathlib import Path
from threading import Lock

import joblib
import numpy as np
import pandas as pd

ARTIFACT_DIR = Path(__file__).resolve().parent / "models/research"

MODEL_IDS = (
    "model_a_baseline",
    "model_a_severity_weighted",
    "model_b_baseline",
    "model_b_severity_weighted",
)

# The approved "flight-delay-safe-34" contract, in training order.
NUMERIC_FEATURES = (
    "Quarter",
    "Month",
    "DayofMonth",
    "DayOfWeek",
    "CRSDepTime",
    "CRSArrTime",
    "CRSElapsedTime",
    "Distance",
    "DistanceGroup",
    "Flight_Number_Marketing_Airline",
    "DOT_ID_Marketing_Airline",
    "OriginAirportID",
    "OriginAirportSeqID",
    "OriginCityMarketID",
    "OriginStateFips",
    "OriginWac",
    "DestAirportID",
    "DestAirportSeqID",
    "DestCityMarketID",
    "DestStateFips",
    "DestWac",
    "DepHour",
    "ArrHour",
    "DayOfYear",
    "IsWeekend",
)
CATEGORICAL_FEATURES = (
    "Origin",
    "Dest",
    "OriginState",
    "DestState",
    "Marketing_Airline_Network",
    "DepTimeBlk",
    "ArrTimeBlk",
    "IATA_Code_Marketing_Airline",
    "Route",
)
FEATURES = NUMERIC_FEATURES + CATEGORICAL_FEATURES
FLOAT32_MAX = float(np.finfo(np.float32).max)


class InvalidRequest(ValueError):
    """The client sent an invalid request; details are safe to return."""

    def __init__(self, message, **details):
        super().__init__(message)
        self.details = details


class ArtifactError(RuntimeError):
    """A saved research artifact is missing or inconsistent."""


def _is_finite_number(value):
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return False
    try:
        # The models use float32, so the value must be finite there too.
        return math.isfinite(value) and abs(value) <= FLOAT32_MAX
    except OverflowError:
        return False


def validate_features(features):
    """Require exactly the 34 contract features with valid types."""
    if not isinstance(features, dict):
        raise InvalidRequest("features must be a JSON object")

    missing = [name for name in FEATURES if name not in features]
    extra = [name for name in features if name not in FEATURES]
    if missing or extra:
        raise InvalidRequest("Input schema mismatch", missing=missing, extra=extra)

    for name in NUMERIC_FEATURES:
        if not _is_finite_number(features[name]):
            raise InvalidRequest(f"{name} must be a finite number")
    for name in CATEGORICAL_FEATURES:
        if not isinstance(features[name], str) or not features[name].strip():
            raise InvalidRequest(f"{name} must be a non-empty string")


class ResearchInference:
    """Loads metadata and models on first use and caches one copy of each."""

    def __init__(self, directory=ARTIFACT_DIR):
        self.directory = Path(directory)
        self._lock = Lock()
        self._metadata = None
        self._models = {}

    def _read_metadata(self):
        try:
            manifest = json.loads(
                (self.directory / "run_manifest.json").read_text(encoding="utf-8")
            )
            preprocessing_bytes = (self.directory / "preprocessing.json").read_bytes()
            preprocessing = json.loads(preprocessing_bytes)
            digest = hashlib.sha256(preprocessing_bytes).hexdigest()

            if digest != manifest["preprocessing_metadata_sha256"]:
                raise ArtifactError("preprocessing.json does not match the run manifest")
            if tuple(manifest["feature_contract"]["features"]) != FEATURES:
                raise ArtifactError("Run manifest uses a different feature contract")

            summaries = {item["experiment_id"]: item for item in manifest["experiments"]}
            models = {}
            for model_id in MODEL_IDS:
                saved = json.loads(
                    (self.directory / model_id / "threshold.json").read_text(
                        encoding="utf-8"
                    )
                )
                threshold = saved["selected_validation_threshold"]
                if (
                    saved["experiment_id"] != model_id
                    or saved["preprocessing_metadata_sha256"] != digest
                    or tuple(saved["feature_contract"]["features"]) != FEATURES
                    or threshold != summaries[model_id]["selected_validation_threshold"]
                ):
                    raise ArtifactError(f"Inconsistent threshold file for {model_id}")
                if not (self.directory / model_id / "model.joblib").is_file():
                    raise ArtifactError(f"Missing model file for {model_id}")
                models[model_id] = {
                    "delay_threshold_minutes": saved["target_threshold_minutes"],
                    "severity_weighted": saved["severity_weighted"],
                    "decision_threshold": threshold,
                }

            return {
                "models": models,
                "codes": {
                    name: {
                        category: code
                        for code, category in enumerate(
                            preprocessing["categorical_vocabularies"][name]
                        )
                    }
                    for name in CATEGORICAL_FEATURES
                },
                "unknown_code": preprocessing["categorical_unknown_value"],
            }
        except (OSError, KeyError, TypeError, ValueError) as error:
            raise ArtifactError(f"Cannot read research metadata: {error}") from error

    def metadata(self):
        with self._lock:
            if self._metadata is None:
                self._metadata = self._read_metadata()
            return self._metadata

    def _model(self, model_id):
        # The lock stops concurrent first requests loading the same model twice.
        with self._lock:
            if model_id not in self._models:
                try:
                    model = joblib.load(self.directory / model_id / "model.joblib")
                except Exception as error:
                    raise ArtifactError(f"Cannot load {model_id}: {error}") from error
                if (
                    tuple(getattr(model, "feature_names_in_", ())) != FEATURES
                    or model.classes_.tolist() != [0, 1]
                ):
                    raise ArtifactError(f"{model_id} does not match the feature contract")
                self._models[model_id] = model
            return self._models[model_id]

    def encode(self, features):
        """Return a one-row float32 frame in training order, and unseen categories."""
        metadata = self.metadata()
        values = [features[name] for name in NUMERIC_FEATURES]
        unknown = []
        for name in CATEGORICAL_FEATURES:
            code = metadata["codes"][name].get(features[name])
            if code is None:
                unknown.append(name)
                code = metadata["unknown_code"]
            values.append(code)
        frame = pd.DataFrame(np.array([values], dtype=np.float32), columns=FEATURES)
        return frame, unknown

    def health(self):
        models = self.metadata()["models"]
        return {
            "status": "ok",
            "features": len(FEATURES),
            "models": [
                {"id": model_id, **models[model_id], "loaded": model_id in self._models}
                for model_id in MODEL_IDS
            ],
        }

    def predict(self, data):
        if not isinstance(data, dict):
            raise InvalidRequest("Expected a JSON object")
        unexpected = [name for name in data if name not in ("model", "features")]
        if unexpected:
            raise InvalidRequest(
                "Request must contain only model and features", extra=unexpected
            )
        model_id = data.get("model")
        if not isinstance(model_id, str) or model_id not in MODEL_IDS:
            raise InvalidRequest(
                "model must be one of the available models",
                available_models=list(MODEL_IDS),
            )
        validate_features(data.get("features"))

        info = self.metadata()["models"][model_id]
        frame, unknown = self.encode(data["features"])
        probability = float(self._model(model_id).predict_proba(frame)[0][1])
        # Same rule as the research evaluation: probability >= frozen threshold.
        prediction = int(probability >= info["decision_threshold"])
        minutes = info["delay_threshold_minutes"]

        return {
            "model": model_id,
            **info,
            "prediction": prediction,
            "label": (
                f"Delayed by {minutes} minutes or more"
                if prediction
                else f"Not delayed by {minutes} minutes or more"
            ),
            "delay_probability": probability,
            "unknown_categories": unknown,
            "disclaimer": "Research prototype; not a guarantee of flight status.",
        }
