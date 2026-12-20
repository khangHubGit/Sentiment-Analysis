"""Vietnamese review cleaning, identical to the thesis notebook 01_CleaningData.

Every model was trained on text that went through these exact steps, so
serving must run them too (skipping them was the v1 demo's train/serve skew).
"""
from __future__ import annotations

import re
import unicodedata
from functools import lru_cache
from pathlib import Path

from pyvi import ViTokenizer

from .config import settings

_URL = re.compile(r"http\S+|www\S+|https\S+")
_HTML = re.compile(r"<.*?>")
_REPEAT = re.compile(r"([a-zà-ỹđ])\1+")
_PUNCT = re.compile(r"[^\w\s]")
_DIGITS = re.compile(r"\d+")
_SPACES = re.compile(r"\s+")


def _read_lines(path: Path) -> list[str]:
    if not path.exists():
        return []
    return [line.strip() for line in path.read_text(encoding="utf-8").splitlines() if line.strip()]


@lru_cache(maxsize=1)
def teencode() -> dict[str, str]:
    mapping: dict[str, str] = {}
    for line in _read_lines(settings.artifacts_dir / "02_PreProcessingData" / "teencode.txt"):
        parts = line.split()
        if len(parts) >= 2:
            mapping[parts[0].lower()] = " ".join(parts[1:])
    return mapping


@lru_cache(maxsize=1)
def stopwords() -> frozenset[str]:
    return frozenset(w.lower() for w in _read_lines(settings.artifacts_dir / "02_PreProcessingData" / "stopword.txt"))


def clean(raw: str) -> str:
    """Return the model-ready text: normalised, teencode resolved, stopwords out, word-segmented."""
    text = unicodedata.normalize("NFC", raw or "").lower().strip()
    text = _HTML.sub(" ", _URL.sub(" ", text))
    text = _REPEAT.sub(r"\1", text)
    text = _SPACES.sub(" ", _DIGITS.sub(" ", _PUNCT.sub(" ", text))).strip()

    tc = teencode()
    resolved = " ".join(tc.get(w, w) for w in text.split())
    sw = stopwords()
    kept = " ".join(w for w in resolved.split() if w not in sw)

    # A review made only of stopwords ("ok", "tạm") still deserves a prediction.
    to_segment = kept or resolved or (raw or "").lower().strip()
    if not to_segment:
        return ""
    return _SPACES.sub(" ", ViTokenizer.tokenize(to_segment)).strip()
