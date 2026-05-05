from fastapi import FastAPI

from app.model_service import model_service
from app.schemas import PredictRequest, RetrainResponse, TrainingSample

app = FastAPI(title="ShieldScope AI Service", version="1.0.0")


@app.get("/health")
def health() -> dict:
    return {
        "success": True,
        "status": "ok",
        "metrics": model_service.model_bundle.get("metrics", {}),
    }


@app.post("/predict")
def predict(payload: PredictRequest) -> dict:
    prediction = model_service.predict(payload.features.model_dump())
    return prediction


@app.post("/train")
def train() -> dict:
    bundle = model_service.train_and_save()
    return {
        "success": True,
        "message": "Model trained successfully",
        "metrics": bundle.get("metrics", {}),
    }


@app.post("/training-samples", response_model=RetrainResponse)
def add_training_sample(sample: TrainingSample) -> RetrainResponse:
    pending_count = model_service.append_training_sample(sample.features.model_dump(), sample.label)
    retrained, samples_seen = model_service.retrain_if_needed()
    message = "Model retrained from pending samples" if retrained else "Training sample queued"
    return RetrainResponse(success=True, message=message, samples_seen=max(samples_seen, pending_count))


@app.post("/retrain", response_model=RetrainResponse)
def retrain() -> RetrainResponse:
    retrained, samples_seen = model_service.retrain_if_needed()
    return RetrainResponse(
        success=True,
        message="Retraining completed" if retrained else "Threshold not reached yet",
        samples_seen=samples_seen,
    )

