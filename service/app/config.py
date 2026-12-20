"""Settings for the model service, read once from the environment."""
from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path


@dataclass(frozen=True)
class ModelSpec:
    id: str
    family: str          # "transformer" | "classical"
    files: tuple[str, ...]  # paths inside the artifacts folder / Hugging Face repo
    # classical
    vectorizer: str = ""
    estimator: str = ""
    # transformer
    model_dir: str = ""
    label_encoder: str = ""


ML_IMB = "03_MachineLearning/saved_models_imbalance"
TR_IMB = "05_TransformerModels/imbalance/phobert_imbalance"
TR_BAL = "05_TransformerModels/balanced/phobert_balanced"

# Every version the service knows how to serve. Which one is production is
# decided by the web app's model registry, not here.
MODELS: dict[str, ModelSpec] = {
    "phobert-imb-v1": ModelSpec(
        id="phobert-imb-v1", family="transformer",
        files=(f"{TR_IMB}/best/*", f"{TR_IMB}/label_encoder.pkl"),
        model_dir=f"{TR_IMB}/best", label_encoder=f"{TR_IMB}/label_encoder.pkl",
    ),
    "phobert-bal-v1": ModelSpec(
        id="phobert-bal-v1", family="transformer",
        files=(f"{TR_BAL}/best/*", f"{TR_BAL}/label_encoder.pkl"),
        model_dir=f"{TR_BAL}/best", label_encoder=f"{TR_BAL}/label_encoder.pkl",
    ),
    "logreg-imb-v1": ModelSpec(
        id="logreg-imb-v1", family="classical",
        files=(f"{ML_IMB}/tfidf_vectorizer.pkl", f"{ML_IMB}/logisticregression.pkl"),
        vectorizer=f"{ML_IMB}/tfidf_vectorizer.pkl", estimator=f"{ML_IMB}/logisticregression.pkl",
    ),
    "linearsvc-imb-v1": ModelSpec(
        id="linearsvc-imb-v1", family="classical",
        files=(f"{ML_IMB}/tfidf_vectorizer.pkl", f"{ML_IMB}/linearsvc.pkl"),
        vectorizer=f"{ML_IMB}/tfidf_vectorizer.pkl", estimator=f"{ML_IMB}/linearsvc.pkl",
    ),
}

SHARED_FILES = ("02_PreProcessingData/teencode.txt", "02_PreProcessingData/stopword.txt")


def _csv(name: str, default: str) -> tuple[str, ...]:
    return tuple(x.strip() for x in os.getenv(name, default).split(",") if x.strip())


@dataclass(frozen=True)
class Settings:
    artifacts_dir: Path = field(default_factory=lambda: Path(os.getenv("ARTIFACTS_DIR", "/tmp/artifacts" if os.getenv("VERCEL") else "/data/artifacts")).resolve())
    hf_repo: str = os.getenv("HF_MODEL_REPO", "bentheStain/tiki-sentiment-models")
    service_key: str = os.getenv("SERVICE_KEY", "")
    preload: tuple[str, ...] = _csv("PRELOAD_MODELS", "logreg-imb-v1,linearsvc-imb-v1")
    max_texts: int = int(os.getenv("MAX_TEXTS_PER_CALL", "100"))
    max_chars: int = int(os.getenv("MAX_CHARS_PER_TEXT", "1000"))
    max_len: int = int(os.getenv("TRANSFORMER_MAX_LEN", "128"))
    batch_size: int = int(os.getenv("TRANSFORMER_BATCH", "32"))
    torch_threads: int = int(os.getenv("TORCH_THREADS", "2"))


settings = Settings()
