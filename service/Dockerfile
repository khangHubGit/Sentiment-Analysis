# Hugging Face Spaces (Docker, CPU Basic: 2 vCPU, 16 GB RAM, free)
FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 \
    HF_HOME=/tmp/hf ARTIFACTS_DIR=/home/user/artifacts \
    HF_MODEL_REPO=bentheStain/tiki-sentiment-models \
    PRELOAD_MODELS=phobert-imb-v1,logreg-imb-v1

RUN useradd -m -u 1000 user
WORKDIR /home/user/service
COPY requirements-phobert.txt .
RUN pip install --no-cache-dir -r requirements-phobert.txt
COPY app ./app
USER user
EXPOSE 7860
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "7860"]
