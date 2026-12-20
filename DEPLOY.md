# Deploy (all free tiers, no card)

About 15 minutes, once. After that every push to `main` deploys itself.

## 1. Supabase (database + sign-in)
1. Create a free project at supabase.com. Save the database password.
2. **Settings → API**: copy the Project URL, the `anon` key and the `service_role` key.
3. **Account → Access Tokens**: create a token.
4. **Authentication → URL Configuration**: set Site URL to your Vercel URL and add `https://<your-vercel-url>/auth/callback` to Redirect URLs.

## 2. Vercel (model service)
Reuse the project of the old API (`tiki-sentiment-api`) or create a new one. Either way it runs on the free Hobby plan.
1. Point the project at this repo (**Settings → Git**), or **Add New → Project** and import it.
2. **Settings → Build and Deployment → Root Directory**: `service`.
3. **Environment Variables**: `SERVICE_KEY` = the same random string as `MODEL_SERVICE_KEY` below.
4. Deploy, then open `https://<that project>.vercel.app/health`.

This serves the TF-IDF models. PhoBERT needs about 1.5 GB of memory, which no free host gives; it stays in the registry as "Not deployed".

## 3. GitHub (this repo → Settings → Secrets and variables → Actions)
| Kind | Name | Value |
|---|---|---|
| Secret | `SUPABASE_ACCESS_TOKEN` | from 1.3 |
| Secret | `SUPABASE_DB_PASSWORD` | from 1.1 |
| Variable | `SUPABASE_PROJECT_REF` | the id in your Project URL (`https://<ref>.supabase.co`) |
| Secret | `MODEL_SERVICE_KEY` | any long random string, e.g. from `openssl rand -hex 32` |

Then **Actions → Deploy database → Run workflow**.

## 4. Vercel (website)
Reuse the old demo project (`tiki-sentiment-intelligence`) or create a new one.
1. Point it at this repo and set **Root Directory** to `web`.
2. Environment variables: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (step 1.2), `MODEL_SERVICE_URL` (the URL from step 2.4), `MODEL_SERVICE_KEY` (same value as in GitHub), `NEXT_PUBLIC_SITE_URL` (your Vercel URL).
3. Deploy, then sign up first: the first account becomes the admin.

## Free-tier notes
- Supabase pauses a free project after 7 days without traffic; open the dashboard to resume it.
- The model service downloads its 2 MB of model files on a cold start, so the first request after a quiet spell takes a few seconds.
- Usage is capped at 2,000 reviews per user per day and 20,000 in total (change in `app_settings`).
