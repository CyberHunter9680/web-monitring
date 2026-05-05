from pydantic import BaseModel, Field


class FraudFeatures(BaseModel):
    domain_age: float = Field(ge=0, le=1)
    https_status: float = Field(ge=0, le=1)
    phone_validity: float = Field(ge=0, le=1)
    address_validity: float = Field(ge=0, le=1)
    negative_keywords_count: float = Field(ge=0, le=1)
    price_anomaly: float = Field(ge=0, le=1)
    review_sentiment: float = Field(ge=0, le=1)
    has_email: float = Field(ge=0, le=1)
    crime_moderate_count: float = Field(ge=0, le=1)


class PredictRequest(BaseModel):
    features: FraudFeatures


class TrainingSample(BaseModel):
    features: FraudFeatures
    label: str = Field(pattern="^(Safe|Suspicious|High Risk)$")


class RetrainResponse(BaseModel):
    success: bool
    message: str
    samples_seen: int

