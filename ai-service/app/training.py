from __future__ import annotations

import csv
from pathlib import Path

import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline


FEATURE_COLUMNS = [
    "domain_age",
    "https_status",
    "phone_validity",
    "address_validity",
    "negative_keywords_count",
    "price_anomaly",
    "review_sentiment",
    "has_email",
    "crime_moderate_count",
]

LABEL_ORDER = ["Safe", "Suspicious", "High Risk"]


def dataset_to_arrays(dataset: list[dict]) -> tuple[np.ndarray, np.ndarray]:
    features = np.array(
        [[float(row[column]) for column in FEATURE_COLUMNS] for row in dataset],
        dtype=float,
    )
    labels = np.array([row["label"] for row in dataset], dtype=object)
    return features, labels


def write_dataset(dataset_path: Path, dataset: list[dict]) -> None:
    dataset_path.parent.mkdir(parents=True, exist_ok=True)
    with dataset_path.open("w", newline="", encoding="utf-8") as csv_file:
        writer = csv.DictWriter(csv_file, fieldnames=[*FEATURE_COLUMNS, "label"])
        writer.writeheader()
        writer.writerows(dataset)


def read_dataset(dataset_path: Path) -> list[dict]:
    with dataset_path.open("r", newline="", encoding="utf-8") as csv_file:
        reader = csv.DictReader(csv_file)
        return [
            {
                **{column: float(row[column]) for column in FEATURE_COLUMNS},
                "label": row["label"],
            }
            for row in reader
        ]


def _generate_row(rng: np.random.Generator) -> dict:
    domain_age = float(rng.uniform(0, 1))
    https_status = float(rng.choice([0, 1], p=[0.18, 0.82]))
    phone_validity = float(rng.choice([0, 1], p=[0.25, 0.75]))
    address_validity = float(rng.choice([0, 1], p=[0.35, 0.65]))
    negative_keywords_count = float(rng.uniform(0, 1))
    price_anomaly = float(rng.choice([0, 1], p=[0.74, 0.26]))
    review_sentiment = float(rng.uniform(0, 1))
    has_email = float(rng.choice([0, 1], p=[0.2, 0.8]))
    crime_moderate_count = float(rng.uniform(0, 1))

    risk_signal = (
        (1 - domain_age) * 0.15
        + (1 - https_status) * 0.12
        + (1 - phone_validity) * 0.1
        + (1 - address_validity) * 0.1
        + negative_keywords_count * 0.15
        + price_anomaly * 0.16
        + (1 - review_sentiment) * 0.05
        + (1 - has_email) * 0.07
        + crime_moderate_count * 0.1
    )

    if risk_signal >= 0.65:
        label = "High Risk"
    elif risk_signal >= 0.4:
        label = "Suspicious"
    else:
        label = "Safe"

    return {
        "domain_age": domain_age,
        "https_status": https_status,
        "phone_validity": phone_validity,
        "address_validity": address_validity,
        "negative_keywords_count": negative_keywords_count,
        "price_anomaly": price_anomaly,
        "review_sentiment": review_sentiment,
        "has_email": has_email,
        "crime_moderate_count": crime_moderate_count,
        "label": label,
    }


def load_or_create_dataset(dataset_path: Path, rows: int = 600) -> list[dict]:
    if dataset_path.exists():
        return read_dataset(dataset_path)

    rng = np.random.default_rng(42)
    data = [_generate_row(rng) for _ in range(rows)]
    write_dataset(dataset_path, data)
    return data


def build_model(random_state: int = 42) -> Pipeline:
    return Pipeline(
        steps=[
            (
                "model",
                RandomForestClassifier(
                    n_estimators=220,
                    max_depth=10,
                    min_samples_leaf=2,
                    random_state=random_state,
                ),
            )
        ]
    )


def train_bundle(dataset: list[dict]) -> dict:
    features, labels = dataset_to_arrays(dataset)
    X_train, X_test, y_train, y_test = train_test_split(
        features, labels, test_size=0.2, random_state=42, stratify=labels
    )

    pipeline = build_model()
    pipeline.fit(X_train, y_train)

    accuracy = pipeline.score(X_test, y_test)
    return {
        "pipeline": pipeline,
        "feature_columns": FEATURE_COLUMNS,
        "label_order": LABEL_ORDER,
        "metrics": {
            "accuracy": float(round(accuracy, 4)),
            "rows": int(len(dataset)),
        },
    }
