from pathlib import Path

import joblib

from app.training import load_or_create_dataset, train_bundle


def main() -> None:
    dataset_path = Path("data/generated_training_data.csv")
    model_path = Path("artifacts/fraud_model.joblib")
    dataset = load_or_create_dataset(dataset_path)
    bundle = train_bundle(dataset)
    model_path.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(bundle, model_path)
    print("Model trained successfully")
    print(bundle["metrics"])


if __name__ == "__main__":
    main()

