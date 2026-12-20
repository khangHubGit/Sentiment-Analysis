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
| `service/` | Hugging Face Spaces (CPU Basic) | FastAPI, PyTorch, transformers, scikit-learn |
| `supabase/` | Supabase (Free) | Postgres, Auth, RLS, SQL functions, pg_cron |

Model weights live in the Hugging Face model repo and load on first use. Nothing here needs a paid tier.

## Honest numbers

| Model | Accuracy | Macro-F1 | Neutral F1 |
|---|---|---|---|
| PhoBERT (original data) — production | 90.8% | 0.664 | 0.31 |
| TF-IDF + Logistic Regression — shadow | 89.5% | 0.607 | — |
| TF-IDF + LinearSVC — staging | 89.5% | 0.597 | — |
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
