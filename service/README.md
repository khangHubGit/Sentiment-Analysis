---
title: Sentiment Analysis Platform model service
emoji: 🛒
colorFrom: yellow
colorTo: blue
sdk: docker
app_port: 7860
pinned: false
---

# Model service

Stateless FastAPI service that serves the thesis models. The web app calls it
with a shared secret; users never reach it directly.

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| GET | `/health` | none | uptime, loaded models, last-hour calls, errors and p95 |
| POST | `/v1/predict` | `X-Service-Key` | `{texts: [...≤100], models: [production, shadow?]}` → labels, probabilities, timing |

Model ids: `phobert-imb-v1`, `phobert-bal-v1`, `logreg-imb-v1`, `linearsvc-imb-v1`.
Weights download from the Hugging Face repo in `HF_MODEL_REPO` on first use.

## Deploy (free)

1. On Vercel, **Add New → Project**, import this repo, set **Root Directory** to `service`. Vercel finds the FastAPI app in `app/main.py` and installs `requirements.txt` (the classical models only).
2. Add the environment variable `SERVICE_KEY` (any long random string). Put the same value in the web app's `MODEL_SERVICE_KEY`.
3. Model files download from the Hugging Face model repo into `/tmp` on the first request.

PhoBERT needs about 1.5 GB of memory: run the `Dockerfile` (which installs `requirements-phobert.txt`) on a host that has it.

## Run locally

```bash
python -m venv .venv && .venv/bin/pip install -r requirements.txt pytest httpx
SERVICE_KEY=dev ARTIFACTS_DIR=./artifacts .venv/bin/uvicorn app.main:app --port 7860
.venv/bin/python -m pytest -q
```
