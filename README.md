# VendorIQ

**AI-powered procurement intelligence for turning vendor proposals into actionable decisions.**

VendorIQ ingests vendor proposal PDFs, extracts each vendor's details with AI, matches them against procurement requirements you define, then scores, ranks, and recommends a vendor using deterministic Python logic. Every recommendation is traceable back to the requirement matches, risks, and evidence that produced it — and every analysis run is kept as a snapshot you can revisit and compare.

<p>
  <a href="https://vendor-iq-iota.vercel.app"><strong>Live App</strong></a> ·
  <a href="https://vendoriq-production-f802.up.railway.app">API</a> ·
  <a href="https://vendoriq-production-f802.up.railway.app/health">Health Check</a>
</p>

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-0.119-009688?logo=fastapi&logoColor=white)
![Python](https://img.shields.io/badge/Python-3.11-3776AB?logo=python&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-SQLAlchemy_2-003B57?logo=sqlite&logoColor=white)
![Gemini](https://img.shields.io/badge/Google_Gemini-google--genai-4285F4?logo=google&logoColor=white)

---

## Table of Contents

- [Overview](#overview)
- [The Problem](#the-problem)
- [Key Features](#key-features)
- [Application Workflow](#application-workflow)
- [System Architecture](#system-architecture)
- [Frontend Architecture](#frontend-architecture)
- [Backend Architecture](#backend-architecture)
- [AI Integration](#ai-integration)
- [Ingestion & Analysis Flow](#ingestion--analysis-flow)
- [Routes & Pages](#routes--pages)
- [API Reference](#api-reference)
- [Technology Stack](#technology-stack)
- [Project Structure](#project-structure)
- [Local Development](#local-development)
- [Environment Variables](#environment-variables)
- [Backend Deployment — Railway](#backend-deployment--railway)
- [Frontend Deployment — Vercel](#frontend-deployment--vercel)
- [Health Check & Deployment Verification](#health-check--deployment-verification)
- [Screenshots / UI Showcase](#screenshots--ui-showcase)
- [Testing & Build Commands](#testing--build-commands)
- [Troubleshooting](#troubleshooting)
- [Security Notes](#security-notes)
- [Known Limitations](#known-limitations)
- [Deployment Status](#deployment-status)

---

## Overview

VendorIQ is a procurement decision-support application. It takes the part of vendor selection that is mechanical — reading proposals, pulling out numbers, checking them against requirements, tallying scores — and automates it, while keeping the decision rules themselves explicit, inspectable, and under your control.

The implemented workflow is:

> **Vendor proposal PDF → ingestion & extraction → requirements → analysis → decision → export / history / AI assistance**

You upload one or more vendor proposal PDFs. VendorIQ extracts the text, uses Gemini to build a structured profile for each vendor, and matches those profiles against the weighted requirements you define. It then scores each vendor across six weighted categories, applies risk penalties, disqualifies vendors that miss mandatory requirements, and ranks the results. The outcome is a recommended vendor with supporting reasoning, which you can export as a decision report, question in chat, or compare against previous analysis runs.

## The Problem

Comparing vendor proposals is usually done by hand: someone reads each PDF, copies figures into a spreadsheet, mentally weighs price against SLA against support terms, and picks a winner. That process has three durable weaknesses:

- **It is slow and repetitive.** Most of the effort is transcription, not judgment.
- **It is inconsistent.** Two evaluators weighing the same proposals rarely reach the same ranking, and one evaluator rarely applies identical standards to the tenth proposal and the first.
- **It is hard to justify afterwards.** When a decision is challenged months later, the reasoning behind it is typically gone — and there is no record of what the requirements were at the time.

VendorIQ addresses all three: extraction is automated, scoring is deterministic and identical for every vendor, and every run is retained as a reviewable snapshot with the evidence that supported it.

## Key Features

- **Vendor proposal PDF upload** — upload proposals directly from the Ingest page.
- **Multiple PDF upload** — process a batch in one submission, with real byte-level upload progress; a single failed file never aborts the rest of the batch.
- **Proposal text extraction** — PDF text is extracted with PyMuPDF before any AI processing.
- **AI vendor profile extraction** — Gemini turns raw proposal text into a structured, schema-validated vendor profile.
- **Vendor management** — list all ingested vendors and delete any of them.
- **Requirement management** — create, edit, and delete requirements, each with a field, target value, comparison operator, weight, and mandatory flag.
- **Requirement matching** — numeric requirements are matched by exact Python comparison; free-text requirements are matched semantically by AI, with an evidence snippet for each result.
- **Vendor analysis** — weighted scoring across six categories with a per-category breakdown.
- **Risk detection** — both rule-based risks and AI-detected qualitative risks, each with severity and evidence.
- **Missing-information reporting** — fields absent from a proposal are reported explicitly rather than guessed or silently filled.
- **Mandatory-requirement disqualification** — a vendor missing a mandatory requirement is flagged as disqualified with the specific reasons listed.
- **Decision workflow** — a Decide page with the recommended vendor, supporting reasoning, and the full ranked comparison.
- **Decision export** — a printable procurement decision report generated from the current analysis.
- **AI assistance (Ask AI)** — a chat interface for asking questions about the current analysis.
- **Analysis history** — every completed run is retained as a snapshot rather than overwritten.
- **Historical run comparison** — compare any two stored runs to see how the recommendation, vendor scores, and requirement-match outcomes changed.
- **Backend health monitoring** — a live in-app indicator showing *BACKEND ONLINE* / *BACKEND OFFLINE*, plus a *NO API KEY* warning when the backend is reachable but Gemini is unconfigured.

## Application Workflow

```mermaid
flowchart TD
    A[Vendor Proposal PDF] --> B[Upload / Ingest]
    B --> C[PDF Text Extraction<br/>PyMuPDF]
    C --> D[AI Profile Extraction<br/>Gemini]
    D --> E[Structured Vendor Profile]
    R[Procurement Requirements] --> F
    E --> F[Vendor Analysis]
    F --> G[Requirement Matching]
    F --> H[Risk Detection]
    G --> I[Deterministic Scoring<br/>& Ranking]
    H --> I
    I --> J[Recommendation]
    J --> K[Decision Page]
    K --> L[Export Decision Report]
    J --> M[Analysis History]
    M --> N[Compare Historical Runs]
    K --> O[Ask AI]

    style D fill:#4285F4,color:#fff
    style I fill:#0f766e,color:#fff
    style J fill:#0f766e,color:#fff
```

## System Architecture

```mermaid
flowchart LR
    subgraph Client["Browser"]
        UI[React SPA<br/>Vite + Tailwind + React Router]
    end

    subgraph Vercel["Vercel"]
        Static[Static build /dist<br/>SPA fallback rewrite]
    end

    subgraph Railway["Railway"]
        API[FastAPI + Uvicorn]
        subgraph Services["Service Layer"]
            PDF[pdf_service]
            EXT[extraction_service]
            MATCH[matching_service]
            RISK[risk_service]
            SCORE[scoring_service]
            REC[recommendation_service]
            CHAT[chat_service]
        end
        DB[(SQLite<br/>/app/data/vendoriq.db)]
        VOL[/Persistent Volume<br/>/app/data/]
    end

    Gemini[Google Gemini API<br/>google-genai]

    UI -->|HTTPS / VITE_API_BASE_URL| API
    Static -.serves.-> UI
    API --> Services
    Services --> DB
    DB -.stored on.-> VOL
    EXT --> Gemini
    MATCH --> Gemini
    RISK --> Gemini
    REC --> Gemini
    CHAT --> Gemini

    style Gemini fill:#4285F4,color:#fff
    style SCORE fill:#0f766e,color:#fff
```

The two services deploy and scale independently: a static frontend bundle on Vercel, and a FastAPI application on Railway backed by a persistent volume.

## Frontend Architecture

A single-page React application built with Vite.

- **Routing** — React Router with seven client-side routes. Because routing is client-side, `frontend/vercel.json` declares an SPA fallback rewrite so deep links and refreshes resolve correctly in production.
- **State** — `AnalysisContext` holds the shared analysis state across pages, so the Analyze, Decide, and Export views read the same result without re-fetching or re-running an analysis.
- **API layer** — every backend call goes through `src/services/api.js`, which reads `VITE_API_BASE_URL` from the environment. No backend URL is hardcoded in components. Uploads use `XMLHttpRequest` specifically to report real byte-level progress, which `fetch()` cannot do.
- **Components** — shared UI primitives at the top level (status pills, score bars, drawers, empty states) with page-specific composites under `components/analyze/` and `components/decide/`.
- **Styling** — Tailwind CSS 4 via the official Vite plugin, with print-specific rules so the export view prints cleanly.

## Backend Architecture

A FastAPI application organized into four layers:

| Layer | Location | Responsibility |
|---|---|---|
| **API routers** | `app/api/` | HTTP surface: `vendors`, `requirements`, `analysis`, `chat`. Request validation and orchestration only. |
| **Services** | `app/services/` | All domain logic — PDF parsing, AI extraction, matching, risk detection, scoring, recommendation, chat. |
| **Schemas** | `app/schemas/` | Pydantic models defining every request, response, and AI output contract. |
| **Persistence** | `app/db/` | SQLAlchemy 2 models plus database initialization and guarded startup migrations. |

Notable design decisions visible in the code:

- **Failure isolation** — one vendor failing mid-analysis does not corrupt the run; that vendor receives a degraded-but-honest result and analysis continues.
- **Guard rails before analysis** — `/analyze` refuses to run without AI configured (503), without at least one successfully processed vendor (400), or without any requirements defined (400). The last guard is deliberate: with no requirements, every requirement-driven category would score a vacuous 100 and every vendor would look artificially perfect.
- **Extraction caching** — a vendor's profile is extracted once and persisted. Since `raw_text` never changes after upload, re-running an analysis does not re-issue extraction calls to Gemini.
- **Centralized error handling** — application-wide handlers log HTTP and unhandled exceptions and return clean JSON, never a stack trace.

## AI Integration

VendorIQ follows one governing principle:

> **The LLM extracts and explains; Python decides.**

Every Gemini call goes through a single module, `app/services/llm_client.py`. No other service instantiates a provider client. That module:

- Requests **schema-constrained JSON output**, generated from the target Pydantic model's JSON schema, and validates the response against that model before returning it.
- Returns a structured `LLMResult` (`ok`, `parsed`, `error`) and **never lets a raw provider exception reach the API layer**.
- Maps provider failures to specific, safe messages — authentication failures, rate limits, provider outages, and network errors are each handled distinctly.
- Returns a clear "AI is not configured" result when `GEMINI_API_KEY` is absent, rather than crashing.

**Where AI is used, and where it deliberately is not:**

| Step | AI or Python | Notes |
|---|---|---|
| PDF text extraction | Python (PyMuPDF) | No model involved. |
| Vendor profile extraction | **AI** | Unstructured proposal text → structured, schema-validated fields. |
| Numeric requirement matching | Python | Exact comparisons — never LLM-judged. |
| Textual requirement matching | **AI** | Semantic matching, batched one call per vendor rather than per requirement. |
| Rule-based risk detection | Python | Deterministic checks over the profile and match results. |
| AI risk detection | **AI** | Qualitative risks a rule cannot express. |
| Scoring, weighting, disqualification | Python | Pure functions, no model call anywhere in `scoring_service.py`. |
| Ranking | Python | Score descending, ties broken by vendor ID so ordering is reproducible. |
| Recommendation *winner* | Python | Chosen deterministically from computed scores. |
| Recommendation *narrative* | **AI** | Phrases strengths and risks that Python already computed. Falls back to a deterministic templated narrative if the model is unavailable — `/analyze` never depends on the LLM to produce a decision. |
| Ask AI chat | **AI** | Answers questions grounded in the stored analysis. |

**Scoring model** (from `scoring_service.py` and `schemas/analysis.py`):

- Category weights — price `0.25`, technical fit `0.25`, SLA `0.20`, implementation `0.15`, support `0.10`, contract terms `0.05`.
- Match quality scores — `yes` 100, `partial` 55, `unknown` 35, `no` 10. A confirmed failure scores *below* missing information, because an unverifiable claim is not as bad as a confirmed miss.
- Risk penalties — high `5.0`, medium `2.0`, low `0.5`, deducted from the weighted total and capped at `20.0` so a long tail of minor risks cannot dominate.
- Price is scored comparatively across the whole batch, so all vendors must be scored together in one pass.
- A category with no applicable requirements scores 100 rather than 0 — nothing was required of it, so it is not penalized.

## Ingestion & Analysis Flow

```mermaid
sequenceDiagram
    participant U as User
    participant F as React Frontend
    participant A as FastAPI
    participant G as Gemini
    participant D as SQLite

    U->>F: Upload proposal PDFs
    F->>A: POST /vendors/upload
    A->>A: Extract text (PyMuPDF)
    A->>D: Persist vendor + raw text
    A-->>F: Per-file results

    U->>F: Define requirements
    F->>A: POST /requirements
    A->>D: Replace requirement set<br/>(supersedes current analysis)

    U->>F: Run analysis
    F->>A: POST /analyze
    loop For each vendor
        A->>G: Extract profile (if not cached)
        G-->>A: Structured profile
        A->>A: Match numeric requirements (Python)
        A->>G: Match textual requirements
        A->>A: Rule-based risks (Python)
        A->>G: AI risk detection
    end
    A->>A: Score, penalize, disqualify, rank (Python)
    A->>G: Phrase recommendation narrative
    A->>D: Supersede previous run, insert snapshot
    A-->>F: Full analysis result

    U->>F: Decide / Export / Ask AI / History
    F->>A: GET /dashboard, /analysis/history, POST /ask
```

## Routes & Pages

Defined in [`frontend/src/App.jsx`](frontend/src/App.jsx):

| Route | Page component | Purpose |
|---|---|---|
| `/` | `IngestPage` | Upload vendor proposal PDFs and manage ingested vendors. |
| `/analyze` | `AnalyzePage` | Vendor comparison, category scores, risk cards, missing-information summary. |
| `/decide` | `DecidePage` | Recommended vendor, supporting reasoning, and full ranking. |
| `/decide/export` | `ExportDecisionPage` | Printable procurement decision report. |
| `/ask` | `AskPage` | Ask questions about the current analysis. |
| `/requirements` | `RequirementsPage` | Create, edit, and delete weighted requirements. |
| `/history` | `HistoryPage` | Browse past analysis runs and compare any two. |

The primary navigation bar links six of these — **INGEST**, **ANALYZE**, **DECIDE**, **ASK AI**, **REQUIREMENTS**, **HISTORY**. The export view is reached from the Decide page.

## API Reference

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/vendors` | List ingested vendors. |
| `POST` | `/vendors/upload` | Upload one or more proposal PDFs and extract their profiles. |
| `DELETE` | `/vendors/{vendor_id}` | Delete a vendor. |
| `GET` | `/requirements` | List current requirements. |
| `POST` | `/requirements` | Replace the current requirement set. |
| `POST` | `/analyze` | Run a new analysis across all vendors and requirements. |
| `GET` | `/dashboard` | Get the current (non-superseded) analysis result. |
| `GET` | `/analysis/history` | List all analysis runs, current and historical. |
| `GET` | `/analysis/history/{analysis_id}` | Get the full snapshot of one analysis run. |
| `POST` | `/ask` | Ask a question about the current analysis. |
| `GET` | `/health` | Backend health and AI-configuration status. |

### Analysis history semantics

Analysis runs are never deleted — each completed `/analyze` call is stored as a snapshot.

- `superseded_at = NULL` marks the **current** run; a non-null value marks a **historical** run.
- A new successful analysis supersedes the previous current run.
- Saving a changed requirement set, or deleting a vendor referenced by the current analysis, supersedes the current run — it never deletes a historical snapshot.
- Comparison fetches two stored snapshots and diffs them client-side: recommendation change, per-vendor score change, and requirement-match outcome changes.

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend framework | React 19 |
| Build tool | Vite 8 |
| Styling | Tailwind CSS 4 |
| Routing | React Router 7 |
| Animation | Motion |
| Linting | oxlint |
| Backend framework | FastAPI 0.119 + Uvicorn |
| Validation / settings | Pydantic 2, pydantic-settings |
| ORM / database | SQLAlchemy 2 + SQLite |
| PDF processing | PyMuPDF |
| AI provider | Google Gemini via `google-genai` |
| Backend tests | pytest + FastAPI `TestClient` |
| Frontend hosting | Vercel |
| Backend hosting | Railway (Nixpacks) |
| Production persistence | Railway volume mounted at `/app/data` |

## Project Structure

```
VendorIQ/
├── backend/
│   ├── app/
│   │   ├── api/                      # FastAPI routers
│   │   │   ├── vendors.py            # upload, list, delete
│   │   │   ├── requirements.py       # list, replace
│   │   │   ├── analysis.py           # analyze, dashboard, history
│   │   │   └── chat.py               # ask
│   │   ├── services/
│   │   │   ├── pdf_service.py        # PyMuPDF text extraction
│   │   │   ├── llm_client.py         # single Gemini integration point
│   │   │   ├── extraction_service.py # proposal text → structured profile
│   │   │   ├── matching_service.py   # numeric (Python) + textual (AI) matching
│   │   │   ├── risk_service.py       # rule-based + AI risk detection
│   │   │   ├── scoring_service.py    # deterministic scoring & ranking
│   │   │   ├── recommendation_service.py
│   │   │   └── chat_service.py
│   │   ├── db/
│   │   │   ├── models.py             # SQLAlchemy models
│   │   │   └── database.py           # engine, session, startup migration
│   │   ├── schemas/                  # Pydantic contracts
│   │   ├── config.py                 # environment-driven settings
│   │   └── main.py                   # app entrypoint, CORS, error handlers
│   ├── data/                         # SQLite DB + uploaded PDFs (gitignored)
│   ├── tests/                        # pytest suite
│   ├── requirements.txt
│   ├── .python-version               # 3.11.9
│   ├── .env.example
│   └── railway.json                  # builder + start command
├── frontend/
│   ├── src/
│   │   ├── pages/                    # 7 route pages
│   │   ├── components/
│   │   │   ├── analyze/              # analyze-page composites
│   │   │   └── decide/               # decide-page composites
│   │   ├── context/AnalysisContext.jsx
│   │   ├── services/api.js           # backend HTTP client
│   │   ├── utils/                    # formatting + analysis helpers
│   │   └── App.jsx                   # routing
│   ├── public/                       # favicon, icons
│   ├── package.json
│   ├── vite.config.js
│   ├── vercel.json                   # SPA fallback rewrite
│   └── .env.example
└── README.md
```

## Local Development

### Backend

```bash
cd backend
pip install -r requirements.txt
cp .env.example .env          # Windows: copy .env.example .env
# set GEMINI_API_KEY in .env
python -m uvicorn app.main:app --reload --port 8000
```

### Frontend (second terminal)

```bash
cd frontend
npm install
cp .env.example .env          # Windows: copy .env.example .env
npm run dev
```

### Local URLs

| Service | URL |
|---|---|
| Frontend | `http://localhost:5173` |
| Backend API | `http://127.0.0.1:8000` |
| Health check | `http://127.0.0.1:8000/health` |

The backend starts successfully without a Gemini API key. Non-AI pages work normally, AI-dependent endpoints return a clear configuration error, and the in-app indicator shows *NO API KEY*.

## Environment Variables

### Backend — `backend/.env` locally, Railway variables in production

| Variable | Required | Default | Purpose |
|---|---|---|---|
| `GEMINI_API_KEY` | Yes, for AI features | _(empty)_ | Enables extraction, matching, risk detection, recommendation, and Ask AI. |
| `GEMINI_MODEL` | No | `gemini-3.7-flash` | Overrides the Gemini model. |
| `ENVIRONMENT` | No | `development` | Environment label; set to `production` in production. |
| `CORS_ORIGINS` | Yes, in production | _(localhost dev origins)_ | Comma-separated allowed frontend origins, e.g. `https://vendor-iq-iota.vercel.app`. When unset, only local development origins are permitted. |

### Frontend — `frontend/.env` locally, Vercel variables in production

| Variable | Required | Default | Purpose |
|---|---|---|---|
| `VITE_API_BASE_URL` | No locally, yes in production | `http://127.0.0.1:8000` | Base URL used to reach the backend API. |

> **Secrets never belong in Git.** Both `.env.example` files are templates with no secret values, and both `.env` paths are gitignored. Set real values only through the Railway and Vercel dashboards. No API key appears anywhere in this repository.

## Backend Deployment — Railway

Declared in [`backend/railway.json`](backend/railway.json), plus dashboard settings:

| Setting | Value |
|---|---|
| Root Directory | `backend/` |
| Builder | Nixpacks |
| Start command | `uvicorn app.main:app --host 0.0.0.0 --port $PORT` |
| Restart policy | `ON_FAILURE` |
| Python version | `3.11.9` (pinned in `backend/.python-version`) |
| Persistent volume mount | `/app/data` |
| Environment variables | `GEMINI_API_KEY`, `GEMINI_MODEL`, `ENVIRONMENT=production`, `CORS_ORIGINS` |

**Why the volume mounts at `/app/data`:** the backend resolves its data directory relative to the application root — the SQLite database at `data/vendoriq.db` and uploaded PDFs under `data/uploads/`. Because the Railway service uses `backend/` as its root directory, the application deploys to `/app` in the container, making that directory `/app/data`. Mounting the persistent volume there is what preserves the database and uploaded proposals across redeploys and restarts; without it, the container filesystem is ephemeral and every deploy would discard all data.

## Frontend Deployment — Vercel

| Setting | Value |
|---|---|
| Root Directory | `frontend/` |
| Framework | Vite |
| Install Command | `npm install` |
| Build Command | `npm run build` |
| Output Directory | `dist` |
| Environment variable | `VITE_API_BASE_URL` |

`VITE_API_BASE_URL` must point at the deployed Railway backend. Vite inlines this value at **build time**, so it must be set before the build runs — changing it later requires a redeploy to take effect.

[`frontend/vercel.json`](frontend/vercel.json) provides the SPA fallback so client-side routes such as `/requirements` and `/history` resolve on direct navigation or refresh:

```json
{
  "rewrites": [
    { "source": "/(.*)", "destination": "/index.html" }
  ]
}
```

## Health Check & Deployment Verification

`GET /health` returns:

```json
{
  "status": "ok",
  "app": "VendorIQ",
  "ai_configured": true
}
```

- **`status`** — the backend process is up and serving requests.
- **`app`** — the configured application name.
- **`ai_configured`** — whether a Gemini API key is present in the backend environment. When `false`, the app still runs but AI-dependent endpoints return a configuration error. This reflects key presence only, not a live call to Gemini.

**Verification checklist**

- [x] Railway deployment completes successfully
- [x] Backend `/health` returns HTTP 200
- [x] `ai_configured` is `true`
- [x] Vercel deployment status is Ready
- [x] Frontend loads successfully
- [x] Backend indicator shows *BACKEND ONLINE*
- [x] Requirements and History navigation items are visible
- [x] Frontend communicates successfully with the Railway backend
- [x] Git working tree is clean

## Screenshots / UI Showcase

Captured from the running application with five real vendor proposals scored against eight procurement requirements.

### 1. Ingest

Upload vendor proposal PDFs. Each file is parsed and profiled, and every ingested vendor is listed with its page/word count and extraction status.

![VendorIQ Ingest](docs/screenshots/ingest.png)

### 2. Requirements

Define the weighted requirements every vendor is scored against — type, field, comparison operator, target value, weight, and whether the requirement is mandatory.

![VendorIQ Requirements](docs/screenshots/requirements.png)

### 3. Analyze

The full comparison: ranked vendors, per-category score breakdown, a requirement-compliance matrix, overall compliance, top risks, and missing information.

![VendorIQ Analyze](docs/screenshots/analyze.png)

### 4. Decide

The recommended vendor with its supporting reasoning, decision confidence, key risks, and why each alternative ranks below it — including the specific mandatory requirement that disqualified it.

![VendorIQ Decide](docs/screenshots/decide.png)

### 5. Export Decision

A printable procurement decision report: score breakdown by weighted category, requirement compliance with target vs. vendor value, and the ranked alternatives.

![VendorIQ Export Decision](docs/screenshots/export.png)

### 6. Ask AI

Questions answered strictly from the uploaded proposal text, with the supporting evidence snippet and source vendor shown for each claim.

![VendorIQ Ask AI](docs/screenshots/ask-ai.png)

### 7. History & Comparison

Every past run stays available with its current/superseded status. Selecting two runs shows the recommendation change, per-vendor score deltas, and requirement-match outcome changes.

![VendorIQ History and Comparison](docs/screenshots/history.png)

## Testing & Build Commands

### Backend (from `backend/`)

```bash
pytest
```

> `pytest` and `httpx` (required by FastAPI's `TestClient`) are development-only dependencies and are **not** in `requirements.txt`, which holds runtime dependencies only. Install them separately:
>
> ```bash
> pip install pytest httpx
> ```

### Frontend (from `frontend/`)

```bash
npm run build    # production build → dist/
npm run lint     # oxlint
```

## Troubleshooting

| Symptom | Likely cause and fix |
|---|---|
| **Railway build fails** | Confirm Root Directory is `backend/`, not the repository root, so `requirements.txt` and `railway.json` are found. Check the Python version resolves against `.python-version` (3.11.9) and review the Nixpacks log for the failing dependency. |
| **`/health` does not respond** | The start command must bind Railway's injected port: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`. Binding `127.0.0.1` or a fixed port makes the service unreachable. Check deploy logs for a startup exception. |
| **`ai_configured` is `false`** | `GEMINI_API_KEY` is missing or empty in Railway variables. Add it and redeploy — settings are read once at startup. |
| **CORS errors in the console** | The frontend origin is not in `CORS_ORIGINS`. Set it to the live Vercel URL (comma-separated for multiple, no trailing slash) and redeploy the backend. |
| **Vercel routes 404 on refresh** | The SPA fallback is missing. Ensure `frontend/vercel.json` exists and Root Directory is `frontend/` so Vercel picks it up. |
| **Data disappears after redeploy** | No persistent volume, or one mounted at the wrong path. Attach a Railway volume mounted exactly at `/app/data`. |
| **Frontend cannot reach the backend** | `VITE_API_BASE_URL` is unset, wrong, or changed without a rebuild. Because Vite inlines it at build time, update it in Vercel and redeploy. Verify the backend directly via `/health`. |
| **Analysis returns 400** | `/analyze` requires at least one successfully processed vendor *and* at least one defined requirement. Both guards are intentional. |

## Security Notes

- **Never commit `.env` files.** `backend/.env` and `frontend/.env` are gitignored; only the `.env.example` templates are tracked, and they contain no secret values.
- **Never expose `GEMINI_API_KEY`.** It is backend-only. The frontend never reads, receives, or transmits it — all Gemini calls originate from the backend.
- **Use platform environment variables for secrets** — Railway for the backend, Vercel for the frontend.
- **No production secrets or URLs are hardcoded in source.** The frontend reads its API base URL from `VITE_API_BASE_URL`.
- **Protect uploaded proposal data.** Uploaded PDFs and extracted vendor data persist on the backend volume, and the application has no authentication — treat any deployment as reachable by anyone with the URL, and avoid uploading genuinely confidential proposals to a public instance.

## Known Limitations

- **Historical requirement definitions are not preserved.** Each snapshot stores the match *outcome* (matched/unmatched, quality, evidence, vendor value) but not the requirement's target value, operator, or weight at the time of that run. If a requirement's own definition changed between two compared runs, that change cannot be reconstructed — only whether the outcome changed. The comparison UI states this limitation as well.
- **No authentication or multi-user support** — the application is single-tenant.
- **No rate limiting** on the AI-backed endpoints (`/analyze`, `/ask`).
- **No automated frontend test suite** — the backend has a pytest suite; frontend verification has been manual and browser-based.
- **No migration framework** — schema changes are applied through small, guarded, idempotent migration steps that run at startup.
- **Analysis latency scales with vendor count**, since extraction, textual matching, and risk detection each involve model calls per vendor. Profiles are cached after first extraction, so repeat analyses are faster than the first.

## Deployment Status

VendorIQ is deployed and verified in production:

- **Frontend** — Vercel · https://vendor-iq-iota.vercel.app
- **Backend** — Railway · https://vendoriq-production-f802.up.railway.app
- **AI** — Gemini configured; `/health` reports `ai_configured: true`
- **Persistence** — Railway volume mounted at `/app/data` for the SQLite database and uploaded proposals
- **Health check** — verified returning `{"status":"ok","app":"VendorIQ","ai_configured":true}`
