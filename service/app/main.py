"""Sentiment Analysis Platform model service.

Stateless: it cleans text, runs the requested model versions and returns
probabilities plus timing. Users, quotas and logging live in the web app.
"""
from __future__ import annotations

import hmac
import logging
import threading
import time
from collections import deque
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, Header, HTTPException
from pydantic import BaseModel, Field, field_validator

from .config import MODELS, settings
from .models import registry
from .preprocess import clean

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
log = logging.getLogger("tiki.service")

STARTED_AT = time.time()
_recent: deque[tuple[float, float, bool]] = deque(maxlen=1000)  # (ts, ms, ok)


def _warm() -> None:
    for mid in settings.preload:
        try:
            registry.get(mid)
        except Exception:  # keep serving the models that did load
            log.exception("could not preload %s", mid)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    # Load in the background so the Space reports healthy while PhoBERT loads.
    threading.Thread(target=_warm, daemon=True).start()
    yield


app = FastAPI(title="Sentiment Analysis Platform model service", version="2.0.0", lifespan=lifespan)


def require_key(x_service_key: str = Header(default="")) -> None:
    if not settings.service_key:
        raise HTTPException(503, "SERVICE_KEY is not configured")
    if not hmac.compare_digest(x_service_key.encode(), settings.service_key.encode()):
        raise HTTPException(401, "invalid service key")


class PredictRequest(BaseModel):
    texts: list[str] = Field(min_length=1)
    models: list[str] = Field(min_length=1, max_length=2, description="production first, then an optional shadow")

    @field_validator("texts")
    @classmethod
    def _limit_texts(cls, v: list[str]) -> list[str]:
        if len(v) > settings.max_texts:
            raise ValueError(f"at most {settings.max_texts} texts per call")
        return [t[: settings.max_chars] for t in v]

    @field_validator("models")
    @classmethod
    def _known_models(cls, v: list[str]) -> list[str]:
        unknown = [m for m in v if m not in MODELS]
        if unknown:
            raise ValueError(f"unknown model ids: {unknown}")
        return v


class ModelOutput(BaseModel):
    model: str
    total_ms: float
    ms_per_item: float
    labels: list[str]
    probs: list[list[float]]  # [p_neg, p_neu, p_pos] per text


class PredictResponse(BaseModel):
    clean_texts: list[str]
    preprocess_ms: float
    outputs: list[ModelOutput]


@app.get("/health")
def health() -> dict:
    window = [r for r in _recent if r[0] > time.time() - 3600]
    lat = sorted(r[1] for r in window if r[2])
    return {
        "status": "ok",
        "uptime_s": round(time.time() - STARTED_AT),
        "loaded_models": registry.loaded(),
        "load_seconds": registry.load_seconds,
        "known_models": sorted(MODELS),
        "last_hour": {
            "calls": len(window),
            "errors": sum(1 for r in window if not r[2]),
            "p95_ms": lat[int(0.95 * (len(lat) - 1))] if lat else None,
        },
    }


@app.post("/v1/predict", response_model=PredictResponse, dependencies=[Depends(require_key)])
def predict(req: PredictRequest) -> PredictResponse:
    t_start = time.perf_counter()
    ok = False
    try:
        t0 = time.perf_counter()
        cleaned = [clean(t) for t in req.texts]
        prep_ms = (time.perf_counter() - t0) * 1000
        outputs = []
        for mid in req.models:
            t1 = time.perf_counter()
            preds = registry.predict(mid, cleaned)
            ms = (time.perf_counter() - t1) * 1000
            outputs.append(ModelOutput(
                model=mid,
                total_ms=round(ms, 1),
                ms_per_item=round((ms + prep_ms) / len(cleaned), 2),
                labels=[p.label for p in preds],
                probs=[[p.p_neg, p.p_neu, p.p_pos] for p in preds],
            ))
        ok = True
        return PredictResponse(clean_texts=cleaned, preprocess_ms=round(prep_ms, 1), outputs=outputs)
    finally:
        _recent.append((time.time(), (time.perf_counter() - t_start) * 1000, ok))
