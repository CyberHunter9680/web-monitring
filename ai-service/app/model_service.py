from __future__ import annotations

import csv
import os
from pathlib import Path

import joblib
import numpy as np
from dotenv import load_dotenv

from app.training import (
    FEATURE_COLUMNS,
    LABEL_ORDER,
    load_or_create_dataset,
    read_dataset,
    train_bundle,
    write_dataset,
)

load_dotenv()


class FraudModelService:
    def __init__(self) -> None:
        self.model_path = Path(os.getenv("AI_MODEL_PATH", "artifacts/fraud_model.joblib"))
        self.retrain_threshold = int(os.getenv("AI_BATCH_RETRAIN_THRESHOLD", "20"))
        self.dataset_path = Path("data/generated_training_data.csv")
        self.pending_samples_path = Path("data/pending_training_samples.csv")
        self.model_bundle = None
        self.load_model()

    def load_model(self) -> None:
        if self.model_path.exists():
            self.model_bundle = joblib.load(self.model_path)
            return

        self.train_and_save()

    def train_and_save(self) -> dict:
        dataset = load_or_create_dataset(self.dataset_path)
        self.model_bundle = train_bundle(dataset)
        self.model_path.parent.mkdir(parents=True, exist_ok=True)
        joblib.dump(self.model_bundle, self.model_path)
        return self.model_bundle

    def predict(self, features: dict) -> dict:
        frame = np.array([[float(features[column]) for column in FEATURE_COLUMNS]], dtype=float)
        pipeline = self.model_bundle["pipeline"]
        probabilities = pipeline.predict_proba(frame)[0]
        predicted_label = pipeline.predict(frame)[0]
        class_names = list(pipeline.named_steps["model"].classes_)
        probability_map = dict(zip(class_names, probabilities))
        risk_score = round(
            probability_map.get("High Risk", 0) * 100
            + probability_map.get("Suspicious", 0) * 55
            + probability_map.get("Safe", 0) * 15
        )
        risk_score = max(0, min(100, int(risk_score)))
        classification = (
            "High Risk" if risk_score >= 70 else "Suspicious" if risk_score >= 40 else "Safe"
        )
        return {
            "risk_score": risk_score,
            "classification": classification,
            "predicted_label": predicted_label,
            "probabilities": {name: float(round(probability_map.get(name, 0), 4)) for name in LABEL_ORDER},
            "model": "random-forest",
            "metrics": self.model_bundle.get("metrics", {}),
        }

    def append_training_sample(self, features: dict, label: str) -> int:
        self.pending_samples_path.parent.mkdir(parents=True, exist_ok=True)
        next_row = {
            **{column: float(features[column]) for column in FEATURE_COLUMNS},
            "label": label,
        }

        if self.pending_samples_path.exists():
            updated = read_dataset(self.pending_samples_path)
            updated.append(next_row)
        else:
            updated = [next_row]

        write_dataset(self.pending_samples_path, updated)
        return len(updated)

    def retrain_if_needed(self) -> tuple[bool, int]:
        if not self.pending_samples_path.exists():
            return False, 0

        pending = read_dataset(self.pending_samples_path)
        if len(pending) < self.retrain_threshold:
            return False, len(pending)

        dataset = load_or_create_dataset(self.dataset_path)
        merged = [*dataset, *pending]
        write_dataset(self.dataset_path, merged)
        self.model_bundle = train_bundle(merged)
        joblib.dump(self.model_bundle, self.model_path)
        self.pending_samples_path.unlink(missing_ok=True)
        return True, len(merged)


model_service = FraudModelService()
