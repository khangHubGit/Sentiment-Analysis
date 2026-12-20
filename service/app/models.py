"""Loads thesis model artifacts on demand and runs batched inference."""
from __future__ import annotations

import logging
import pickle
import threading
import time
import warnings
from dataclasses import dataclass
from typing import Any

import joblib
import numpy as np

from .config import MODELS, SHARED_FILES, ModelSpec, settings

log = logging.getLogger("tiki.models")
# The thesis pickles were saved with scikit-learn 1.6/1.8; the pinned 1.8.0 reads them fine.
warnings.filterwarnings("ignore", message="Trying to unpickle estimator")
LABELS = ("neg", "neu", "pos")


@dataclass
class Prediction:
    label: str
    p_neg: float
    p_neu: float
    p_pos: float

    @property
    def confidence(self) -> float:
        return max(self.p_neg, self.p_neu, self.p_pos)


def _to_predictions(probs: np.ndarray, classes: Any) -> list[Prediction]:
    order = [list(map(str, classes)).index(lbl) for lbl in LABELS]
    out = []
    for row in probs:
        p = [float(row[i]) for i in order]
        out.append(Prediction(label=LABELS[int(np.argmax(p))], p_neg=round(p[0], 4), p_neu=round(p[1], 4), p_pos=round(p[2], 4)))
    return out


class ModelRegistry:
    def __init__(self) -> None:
        self._loaded: dict[str, dict[str, Any]] = {}
        self._locks: dict[str, threading.Lock] = {mid: threading.Lock() for mid in MODELS}
        self._download_lock = threading.Lock()
        self.load_seconds: dict[str, float] = {}

    # ── artifacts ──────────────────────────────────────────────────────────
    def _ensure_files(self, spec: ModelSpec) -> None:
        root = settings.artifacts_dir
        wanted = list(SHARED_FILES) + list(spec.files)
        missing = [p for p in wanted if not any(root.glob(p))]
        if not missing:
            return
        if not settings.hf_repo:
            raise RuntimeError(f"{spec.id}: missing {missing} and no HF_MODEL_REPO set")
        with self._download_lock:
            from huggingface_hub import snapshot_download

            log.info("downloading %s from %s", spec.id, settings.hf_repo)
            root.mkdir(parents=True, exist_ok=True)
            snapshot_download(repo_id=settings.hf_repo, local_dir=str(root), allow_patterns=wanted)

    # ── loading ────────────────────────────────────────────────────────────
    def get(self, model_id: str) -> dict[str, Any]:
        if model_id not in MODELS:
            raise KeyError(model_id)
        if model_id in self._loaded:
            return self._loaded[model_id]
        with self._locks[model_id]:
            if model_id in self._loaded:
                return self._loaded[model_id]
            spec = MODELS[model_id]
            t0 = time.perf_counter()
            self._ensure_files(spec)
            root = settings.artifacts_dir
            if spec.family == "classical":
                bundle = {
                    "vectorizer": joblib.load(root / spec.vectorizer),
                    "estimator": joblib.load(root / spec.estimator),
                }
            else:
                import torch
                from transformers import AutoModelForSequenceClassification, AutoTokenizer

                torch.set_num_threads(settings.torch_threads)
                with open(root / spec.label_encoder, "rb") as f:
                    le = pickle.load(f)
                bundle = {
                    "tokenizer": AutoTokenizer.from_pretrained(str(root / spec.model_dir)),
                    "model": AutoModelForSequenceClassification.from_pretrained(str(root / spec.model_dir)).eval(),
                    "classes": le.classes_,
                }
            self._loaded[model_id] = bundle
            self.load_seconds[model_id] = round(time.perf_counter() - t0, 2)
            log.info("loaded %s in %.1fs", model_id, self.load_seconds[model_id])
            return bundle

    def loaded(self) -> list[str]:
        return sorted(self._loaded)

    # ── inference ──────────────────────────────────────────────────────────
    def predict(self, model_id: str, texts: list[str]) -> list[Prediction]:
        bundle = self.get(model_id)
        if MODELS[model_id].family == "classical":
            X = bundle["vectorizer"].transform(texts)
            est = bundle["estimator"]
            if hasattr(est, "predict_proba"):
                probs = est.predict_proba(X)
            else:  # LinearSVC: softmax over the decision margins
                d = est.decision_function(X)
                e = np.exp(d - d.max(axis=1, keepdims=True))
                probs = e / e.sum(axis=1, keepdims=True)
            return _to_predictions(probs, est.classes_)

        import torch

        tok, model = bundle["tokenizer"], bundle["model"]
        out: list[np.ndarray] = []
        for i in range(0, len(texts), settings.batch_size):
            chunk = texts[i : i + settings.batch_size]
            enc = tok(chunk, max_length=settings.max_len, truncation=True, padding=True, return_tensors="pt")
            with torch.inference_mode():
                logits = model(**enc).logits
            out.append(torch.softmax(logits, dim=-1).numpy())
        return _to_predictions(np.concatenate(out), bundle["classes"])


registry = ModelRegistry()
