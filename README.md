# VendorIQ

An AI-assisted procurement agent that turns a folder of vendor PDFs into a ranked, defensible vendor decision.

## What is VendorIQ?

Procurement teams typically compare vendors by manually reading proposal PDFs, copying numbers into a spreadsheet, and eyeballing which vendor best fits a set of requirements. That process is slow, inconsistent, and hard to justify after the fact.

VendorIQ automates the parts of this workflow that are mechanical and keeps a human-defined rule set in control of the decision. You upload vendor PDFs and define your own requirements (with a target value, an operator, and a weight per requirement); the system extracts structured vendor profiles from the PDFs, matches each vendor against every requirement, scores and ranks the vendors, surfaces qualitative risks, and produces a recommendation you can export as a decision report or interrogate with a chat interface.

## Key Features

- **Vendor PDF ingestion** — upload one or more vendor proposal PDFs.
- **AI-powered vendor profile extraction** — Gemini extracts structured fields (pricing, terms, capabilities, etc.) from each PDF's text.
- **Requirements management** — create, edit, and delete weighted requirements with a target value and operator.
- **Requirement matching** — each vendor's extracted profile is matched against every requirement.
- **Vendor scoring and ranking** — deterministic, rule-based scoring produces a ranked vendor list.
- **Risk detection** — qualitative risk flags surfaced per vendor.
- **AI-generated recommendation** — a narrative explanation of the top recommendation, grounded in the computed scores.
- **Decide page** — the recommended vendor and the full ranking in one view.
- **Decision export** — a printable/exportable procurement decision report.
- **Ask AI** — a chat interface for asking questions about the current analysis.
- **Analysis history** — every completed analysis run is retained as a snapshot, not overwritten.
- **Comparison of historical analysis runs** — compare two past runs to see how the recommendation, scores, and requirement-match outcomes changed.

## How It Works

```
Vendor PDFs
   → AI extraction (Gemini)
   → structured vendor profiles
   → requirements (target, operator, weight)
   → deterministic matching + scoring (Python)
   → risk analysis
   → recommendation
   → decision / export
   → history / comparison
```

## Architecture

VendorIQ is a two-part application:

- **Backend** — FastAPI + SQLAlchemy + SQLite. Owns PDF parsing, all AI calls, matching, scoring, ranking, risk detection, and persistence.
- **Frontend** — React (Vite) + Tailwind CSS + React Router. A single-page app that walks through the ingest → requirements → analyze → decide → export → history flow.

The core design principle is a deliberate split of responsibilities:

> **LLM extracts and explains; Python decides.**

Gemini is used only where judgment over unstructured text is genuinely needed: reading PDF text into structured fields, semantic/textual matching against a requirement, identifying qualitative risks, and writing the narrative explanation behind a recommendation. Every deterministic step — which vendor scores highest, how a requirement match is weighted, which vendor is ranked first — is plain Python, not a model call. This keeps the actual decision logic auditable and reproducible, while still using AI where it adds real value.

## Tech Stack

**Backend:** Python, FastAPI, SQLAlchemy, SQLite, Google Gemini (`google-genai`), PyMuPDF (PDF text extraction), Pydantic

**Frontend:** React, Vite, Tailwind CSS, React Router

## Project Structure

```
backend/
  app/
    api/          # FastAPI routers: vendors, requirements, analysis, chat
    services/      # PDF parsing, Gemini extraction/matching/risk/recommendation, chat
    db/            # SQLAlchemy models + database/migration setup
    schemas/       # Pydantic request/response models
    config.py       # Settings loaded from backend/.env
    main.py         # FastAPI app entrypoint
  data/             # SQLite database + uploaded PDFs (local, gitignored)
  tests/            # pytest suite

frontend/
  src/
    pages/          # Ingest, Requirements, Analyze, Decide, Export, Ask, History
    components/     # Shared and page-specific UI components
    context/        # AnalysisContext (shared analysis state)
    services/       # api.js — backend HTTP client
    utils/          # Formatting and analysis helper utilities
```

## Local Setup

### Backend (from `backend/`)

```bash
pip install -r requirements.txt
copy .env.example .env
# then set GEMINI_API_KEY in .env
uvicorn app.main:app --reload
```

### Frontend (from `frontend/`)

```bash
npm install
copy .env.example .env
npm run dev
```

### Environment Variables

**`backend/.env`** (from `backend/.env.example`)

| Variable | Required | Default | Purpose |
|---|---|---|---|
| `GEMINI_API_KEY` | Yes, for AI features | _(empty)_ | Enables extraction, matching, risk detection, recommendation narrative, and Ask AI. The app starts and runs without it, but AI-dependent endpoints return a configuration error until it's set. |
| `GEMINI_MODEL` | No | `gemini-3.7-flash` | Overrides the Gemini model used. |
| `ENVIRONMENT` | No | `development` | Environment label. |

**`frontend/.env`** (from `frontend/.env.example`)

| Variable | Required | Default | Purpose |
|---|---|---|---|
| `VITE_API_BASE_URL` | No | `http://127.0.0.1:8000` | Base URL the frontend uses to reach the backend API. |

### Running

- Backend: `http://127.0.0.1:8000` (health check at `GET /health`)
- Frontend: `http://localhost:5173`

## Application Flow

**Ingest → Requirements → Analyze → Decide → Export → Ask AI → History**

1. **Ingest** — upload vendor PDFs; each is parsed and profiled.
2. **Requirements** — define/edit the weighted requirements vendors are evaluated against.
3. **Analyze** — run the analysis: matching, scoring, risk detection, and recommendation for all ingested vendors.
4. **Decide** — view the recommended vendor and the full ranked comparison.
5. **Export** — generate a procurement decision report from the current analysis.
6. **Ask AI** — ask questions about the current analysis via chat.
7. **History** — browse past analysis runs and compare any two of them.

## API Reference

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/vendors` | List ingested vendors. |
| `POST` | `/vendors/upload` | Upload a vendor PDF and extract its profile. |
| `DELETE` | `/vendors/{vendor_id}` | Delete a vendor. |
| `GET` | `/requirements` | List current requirements. |
| `POST` | `/requirements` | Replace the current requirement set. |
| `POST` | `/analyze` | Run a new analysis across all vendors and requirements. |
| `GET` | `/dashboard` | Get the current (non-superseded) analysis result. |
| `GET` | `/analysis/history` | List all past analysis runs (current + historical). |
| `GET` | `/analysis/history/{analysis_id}` | Get the full snapshot of one past analysis run. |
| `POST` | `/ask` | Ask a question about the current analysis. |
| `GET` | `/health` | Backend health/status check. |

## Analysis History & Comparison

Analysis runs are never deleted once created — each completed `/analyze` call is stored as a snapshot.

- A run with `superseded_at = NULL` is the **current** run.
- A run with a non-null `superseded_at` is **historical/superseded**.
- A new successful analysis supersedes the previous current run.
- Editing and saving the requirements set, or deleting a vendor referenced by the current analysis, supersedes the current run — it does not delete any historical snapshot.
- History comparison works by fetching two selected stored snapshots and diffing them client-side (recommendation, vendor scores, and requirement-match outcomes).

**Known limitation:** requirement snapshots stored with each analysis run capture the match outcome (matched/unmatched, match quality, evidence) but not the requirement's target value, operator, or weight *at the time of that run*. If a requirement's definition itself changed between two compared runs, that specific change cannot be shown or reconstructed — only whether the match outcome for that field changed.

## Testing

**Backend** (from `backend/`):

```bash
pytest
```

**Frontend** (from `frontend/`):

```bash
npm run build   # production build check
npm run lint    # oxlint
```

No end-to-end or frontend unit test suite currently exists.

## Known Limitations

- Historical analysis snapshots do not preserve the requirement target value, operator, or weight at the time of the run — only the match outcome (see above).
- No frontend automated test suite (backend has pytest coverage; frontend verification has been manual/browser-based).
- No authentication or multi-user support — single local user/session.
- No rate limiting on AI-backed endpoints (`/analyze`, `/ask`).
- No database migration framework — schema changes are handled with small, guarded, idempotent migration steps run at startup.

## Security / Environment Notes

- `GEMINI_API_KEY` is a backend-only secret and belongs in `backend/.env`. It is never read by, sent to, or exposed in the frontend.
- Do not commit `.env` files. Both `backend/.env.example` and `frontend/.env.example` are provided as templates — copy them to `.env` locally and fill in real values there.

## Future Improvements

The following are **not implemented** and are listed only as possible future work:

- Preserve full requirement definitions (target, operator, weight) per historical snapshot for exact run-to-run comparison.
- Automated frontend test coverage.
- Authentication and multi-user support.
- Rate limiting on AI-backed endpoints.

## Deployment

VendorIQ deploys as two independent services: the backend (FastAPI) on Railway, and the frontend (Vite/React) on Vercel.

### Backend — Railway

- **Root directory:** `backend/`
- **Install command:** `pip install -r requirements.txt`
- **Start command:** `uvicorn app.main:app --host 0.0.0.0 --port $PORT` (already declared in `backend/railway.json`)
- **Python version:** pinned via `backend/.python-version` (3.11, matching the version the test suite is verified against)
- **Persistent Volume (required):** attach a Railway Volume mounted at `backend/data`. This directory holds the SQLite database and uploaded PDFs — without a persistent Volume, that data is lost on every redeploy/restart. The Volume itself is created and mounted manually in the Railway dashboard; it is not configured in code.
- **Environment variables (set in the Railway dashboard, never committed):**
  - `GEMINI_API_KEY` — required for AI features. Must exist only on the backend; it is never read by or exposed to the frontend.
  - `GEMINI_MODEL` — optional, overrides the default model.
  - `ENVIRONMENT=production`
  - `CORS_ORIGINS` — comma-separated list of allowed frontend origins, e.g. `https://your-app.vercel.app`. If unset, only the localhost dev origins are allowed.

### Frontend — Vercel

- **Root directory:** `frontend/`
- **Framework preset:** Vite (build command `vite build`, output directory `dist/`, both auto-detected)
- **Environment variable:** `VITE_API_BASE_URL` — the deployed backend's public URL. Vite inlines this at **build time**, so it must be set in the Vercel project before/at build, not only at runtime.

### Notes

- CORS must be updated with the live Vercel URL (via `CORS_ORIGINS` on the backend) after the frontend's URL is known, then the backend redeployed.
- No secrets belong in this README or in either `.env.example` file — set real values only in each platform's environment variable settings.

## Demo / Submission

- **Live Demo:** [To be added]
- **Demo Video:** [To be added]
