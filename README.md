# Sentiment Analysis Platform

Sentiment analysis for Vietnamese product reviews, built as a small SaaS on top of the models
from my graduation thesis (PhoBERT and TF-IDF baselines, trained on 143,040 Tiki reviews).

Upload a CSV, see the positive / neutral / negative mix, read the reviews that need action first,
flag mistakes, or call the same model through an API key. Admins get model monitoring
(latency, errors, label drift, agreement with star ratings, shadow-model agreement),
a model registry with promote and rollback, a feedback review queue, user management and an audit log.

| Part | Where | Stack |
|---|---|---|
| `web/` | Vercel (Hobby) | Next.js 16, React 19, Tailwind v4, Supabase SSR |
| `service/` | Vercel (Hobby, Python) | FastAPI, scikit-learn, pyvi (PhoBERT path: PyTorch, transformers) |
| `supabase/` | Supabase (Free) | Postgres, Auth, RLS, SQL functions, pg_cron |

Model weights live in the Hugging Face model repo and load on first use. Nothing here needs a paid tier. PhoBERT needs about 1.5 GB of memory, more than free hosts give, so the free deployment serves the 1 MB TF-IDF models and PhoBERT waits in the registry.

## Honest numbers

| Model | Accuracy | Macro-F1 | Neutral F1 |
|---|---|---|---|
| TF-IDF + Logistic Regression — production | 89.5% | 0.607 | 0.21 |
| TF-IDF + LinearSVC — shadow | 89.5% | 0.597 | 0.18 |
| PhoBERT (original data) — needs a paid host | 90.8% | 0.664 | 0.31 |
| PhoBERT (balanced data) — archived | 91.7%* | 0.917* | 0.90* |

\* Inflated by leakage: the data was augmented before the train/test split. Kept for the record, never promoted.

## Run locally

```bash
# database
npx supabase start && npx supabase db reset

# model service
cd service && python -m venv .venv && . .venv/bin/activate
pip install -r requirements.txt
SERVICE_KEY=dev-service-key uvicorn app.main:app --port 7860

# web
cd web && cp .env.example .env.local   # fill in the local Supabase keys
npm install && npm run dev
```

The first account to sign up becomes the admin. To put it online, follow [DEPLOY.md](DEPLOY.md).

An independent project, not affiliated with Tiki.
