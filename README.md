# MedIntel AI — Healthcare Business Intelligence Platform

A working prototype of the MedIntel AI platform from the MSME Hackathon 6.0
blueprint: real dashboards, real AI forecasting (not mocked), a working AI
copilot, and an alerting pipeline — built as the actual skeleton of a real
MVP, not throwaway demo code.

**Status:** every module below has been built and smoke-tested end-to-end
against a live backend with 18 months of seeded, realistic hospital data.

---

## What's real vs. what's a documented stand-in

Being upfront about this matters for judge Q&A and for you as you extend it:

| Component | Status |
|---|---|
| Dashboards (patient, bed, blood, medicine, revenue) | **Real** — live SQL aggregations over seeded data |
| Blood demand forecasting (Prophet) | **Real** — trained on 545 days of synthetic history, 80% CI, backtested accuracy (~81% in testing, not the unvalidated 85% from the original pitch doc) |
| Medicine demand forecasting (ARIMA) | **Real** — trained per-medicine on the same history |
| Anomaly detection (Isolation Forest) | **Real** — flags actual outlier days in consumption |
| AI Copilot | **Real but rule-based** — intent-matching NL→SQL, zero external API cost. See "Copilot upgrade path" below for the LLM-backed version |
| Alerts (WhatsApp/email) | **Real logic, log-mode by default** — thresholds fire real alerts; sending via Twilio/SMTP requires you to add credentials (see Configuration) |
| Data | **Synthetic** — 1,200 patients, ~4,200 admissions, 18 months of blood/medicine consumption with realistic seasonality (festival spikes, monsoon/winter medicine demand). This is not real hospital data; replace with a pilot hospital's CSV export or HMS API feed when you get there (Phase 2) |

---

## Architecture

```
frontend/  React + Vite + Tailwind + Recharts
              │  REST (JWT auth)
              ▼
backend/   FastAPI
   ├── routers/       auth, patients, beds, blood, medicine, revenue, copilot, alerts
   ├── ai/             blood_forecast.py (Prophet), medicine_forecast.py (ARIMA),
   │                    anomaly_detection.py (Isolation Forest), copilot.py
   ├── services/       seed_data.py, alerts.py (Twilio/SMTP), alert_scan.py
   ├── models/          SQLAlchemy ORM + Pydantic schemas
   └── core/            config, database, security (JWT/bcrypt), deps (RBAC)
              │
              ▼
        SQLite (medintel.db) — swap DATABASE_URL for Postgres in production
```

This matches the system architecture in the original blueprint (Phases 6–9),
simplified where it made sense for a working prototype:
- Power BI → replaced with Recharts (no BI license needed to run this)
- ARIMA + XGBoost ensemble → ARIMA baseline only for now (ensemble is a
  documented Phase-2 upgrade)
- MongoDB/Redis/Celery → not needed at this scale; add them when you have
  real concurrent load, not before

---

## Quick start

### Backend
```bash
cd backend
python3 -m venv venv && source venv/bin/activate   # optional but recommended
pip install -r requirements.txt --break-system-packages   # or drop the flag inside a venv
python seed.py            # populates 18 months of demo data + 4 demo users
uvicorn app.main:app --reload --port 8000
```
API docs (Swagger) will be at `http://localhost:8000/docs`.

### Frontend
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`. To look around with sample data, set
`SEED_DEMO=true` in `backend/.env` and click a role under "Try the demo
hospital" on the sign-in page.

---

## The demo hospital

`SEED_DEMO=true` (in `backend/.env`, or as an environment variable on the server)
creates a "Demo Hospital" with 18 months of sample data. It is **off by default**,
so a production server never fills up with fake data.

- **One click, no passwords.** Visitors open it from "Try the demo" on the landing
  page or sign-in page (`POST /api/auth/demo` with a role: `admin`,
  `pharmacy_manager`, `blood_bank_manager` or `cfo`). The demo users get new random
  passwords on every start, so nobody can sign in to them with a password.
- **Read-only.** Demo visitors can open every page and ask the Copilot, but any
  change (settings, team, plan, imports, alerts) is refused.
- **Reserved name.** Nobody can sign up a hospital called "Demo Hospital".

New hospitals that sign up always start empty and see a "Get started" checklist.

---

## Configuration (`backend/.env`)

Everything runs with zero configuration out of the box (SQLite, log-mode
alerts). To go live, create `backend/.env`:

```ini
# Production database
DATABASE_URL=postgresql+psycopg://user:password@host:5432/medintel

# JWT — generate with: openssl rand -hex 32
JWT_SECRET=your_random_secret_here

# WhatsApp alerts (Twilio) — leave blank to keep log-mode
TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_WHATSAPP_FROM=whatsapp:+14155238886

# Email alerts (SMTP) — leave blank to keep log-mode
SMTP_HOST=
SMTP_PORT=587
SMTP_USER=
SMTP_PASSWORD=
SMTP_FROM_EMAIL=
```

No code changes needed to flip from log-mode to live sends — `app/services/alerts.py`
checks `settings.alerts_live` / `settings.email_live` automatically.

---

## Copilot upgrade path (Phase 2)

The current copilot (`app/ai/copilot.py`) is a self-contained intent-matcher
— it handles the exact example queries from the blueprint with zero external
API dependency and zero marginal cost. For open-ended questions outside that
pattern set, the documented next step is:

1. Keep the intent-matcher as a fast-path / cost-control layer for common queries.
2. For unmatched questions, call the Claude API (`claude-sonnet-5`) with the
   relevant SQL query results as context, and let the model compose the answer.
3. This requires an `ANTHROPIC_API_KEY` and the `anthropic` Python SDK —
   intentionally left out of this prototype so it runs with zero external
   dependencies and zero API cost during development/demos.

---

## Honest accuracy numbers

Run this to get a real backtested accuracy figure instead of quoting an
unvalidated number in your pitch deck:

```
GET /api/blood/forecast/{blood_group}/accuracy
```

This trains on all-but-the-last-14-days, forecasts the held-out window, and
returns MAPE against actuals. In testing on the seeded data this came back
~81% for O+ — cite *that*, not a number nobody backtested.

---

## What's NOT built yet (be upfront about this with judges/pilots)

- Real HMS/HL7-FHIR integration (blueprint Module: "Integration Layer") —
  the prototype takes seeded data only; CSV/API ingestion is a Phase-2 item
- Patient mobile app / telemedicine analytics (Modules 8, future-ready in
  the blueprint) — deliberately out of scope for the MVP
- Compliance & Audit Dashboard (Module 7 / NABH-NABL checklists) — schema
  supports adding this; not built in this pass
- Multi-tenancy (multiple hospitals on one deployment) — current schema is
  single-hospital; needs a `hospital_id` column added to every table before
  onboarding a second pilot customer
- Production ops: no CI/CD, no monitoring (Prometheus/Grafana), no
  Docker/Kubernetes manifests yet — fine for a pilot, needed before scale

---

## Project layout

```
medintel-ai/
├── backend/
│   ├── app/
│   │   ├── ai/                 # Prophet, ARIMA, anomaly detection, copilot
│   │   ├── core/                # config, db, security, RBAC deps
│   │   ├── models/              # SQLAlchemy models + Pydantic schemas
│   │   ├── routers/             # one file per dashboard module
│   │   ├── services/            # seed data, alerts, alert scanning
│   │   └── main.py
│   ├── requirements.txt
│   └── seed.py
└── frontend/
    ├── src/
    │   ├── api/client.js        # all backend calls
    │   ├── components/           # AppShell, KPICard, CopilotDrawer, etc.
    │   ├── context/AuthContext.jsx
    │   └── pages/                 # Overview, Patients, Beds, Blood, Medicine, Revenue, Alerts, Login
    └── package.json
```
