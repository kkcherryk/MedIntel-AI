<h1 align="center">MedIntel AI</h1>

<p align="center"><b>Hospital business intelligence: beds, blood, medicine, revenue and compliance in one place, with forecasts that say what happens next week.</b></p>

<p align="center">
![React](https://img.shields.io/badge/React-0D1117?style=flat-square&logo=react&logoColor=22D3EE) ![Tailwind](https://img.shields.io/badge/Tailwind-0D1117?style=flat-square&logo=tailwindcss&logoColor=22D3EE) ![FastAPI](https://img.shields.io/badge/FastAPI-0D1117?style=flat-square&logo=fastapi&logoColor=22D3EE) ![SQLAlchemy](https://img.shields.io/badge/SQLAlchemy-0D1117?style=flat-square&logo=sqlalchemy&logoColor=22D3EE) ![Prophet](https://img.shields.io/badge/Prophet-0D1117?style=flat-square&logo=meta&logoColor=22D3EE) ![scikit-learn](https://img.shields.io/badge/scikit--learn-0D1117?style=flat-square&logo=scikitlearn&logoColor=22D3EE) ![Groq](https://img.shields.io/badge/Groq-0D1117?style=flat-square)
</p>

<p align="center">
<a href="https://medintel-ai-app.web.app/welcome">Live app</a> · <a href="TECH_STACK.md">Tech stack notes</a>
</p>

Built for MSME Hackathon 6.0. Hospitals already record admissions, blood units, medicine stock and payments, but the data usually sits in separate spreadsheets and only explains the past. MedIntel AI brings it into one dashboard and adds demand forecasts, anomaly alerts and a copilot that answers questions from the hospital's own data.

## Highlights

- **Forecasting:** Prophet for blood demand by group (with 80% intervals and a backtest endpoint) and ARIMA for each medicine
- **Anomaly detection:** Isolation Forest flags unusual consumption and revenue days
- **Hospital Health Score:** a 0–100 composite of financial, operational, inventory, compliance and patient-care sub-scores, with recommendations
- **AI copilot:** Groq function-calling over the hospital's data when a key is set, with a rule-based intent matcher as the fast path and fallback, limited to what the user's role may see
- **Multi-hospital and role-based:** every record is scoped to its hospital; five staff roles (admin, CFO, pharmacy, blood bank, doctor) with feature-level permissions; JWT auth and bcrypt passwords
- **Product features:** CSV import with validation and templates, NABH/NABL compliance checklists and licence tracking, WhatsApp/SMS/email alerts, plans with Razorpay checkout, Google sign-in and a read-only demo hospital

---

## What's real vs. what's a documented stand-in

What is fully working, and what uses stand-ins:

| Component | Status |
|---|---|
| Dashboards (patient, bed, blood, medicine, revenue) | **Real** — live SQL aggregations over seeded data |
| Blood demand forecasting (Prophet) | **Real** — trained on 545 days of synthetic history, 80% CI, backtested accuracy of ~81% on the seeded data |
| Medicine demand forecasting (ARIMA) | **Real** — trained per-medicine on the same history |
| Anomaly detection (Isolation Forest) | **Real** — flags actual outlier days in consumption |
| AI Copilot | **Real** — Groq function-calling when `GROQ_API_KEY` is set; otherwise (or if the LLM call fails) a rule-based intent matcher answers, at zero API cost |
| Alerts (WhatsApp/email) | **Real logic, log-mode by default** — thresholds fire real alerts; sending via Twilio/SMTP requires you to add credentials (see Configuration) |
| Data | **Synthetic** — 1,200 patients, ~4,200 admissions, 18 months of blood/medicine consumption with realistic seasonality (festival spikes, monsoon/winter medicine demand). This is not real hospital data. Real data can be loaded through the validated CSV import |

---

## Architecture

```
frontend/  React + Vite + Tailwind + Recharts
              │  REST (JWT auth)
              ▼
backend/   FastAPI
   ├── routers/       auth, hospital, patients, beds, blood, medicine, revenue, compliance,
   │                    executive, copilot, alerts, upload, recommendations, subscription, payment
   ├── ai/             blood_forecast.py (Prophet), medicine_forecast.py (ARIMA),
   │                    anomaly_detection.py (Isolation Forest), copilot.py + copilot_llm.py (Groq)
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

# AI copilot (Groq) — leave blank for the rule-based copilot
GROQ_API_KEY=

# Payments (Razorpay) and Google sign-in — optional
RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=
GOOGLE_CLIENT_ID=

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

## How the copilot answers

1. If `GROQ_API_KEY` is set, the question goes to a Groq model with function-calling tools that run queries on the signed-in hospital's data. Tools are filtered by the user's role.
2. If no key is set, or the LLM call fails, the rule-based intent matcher (`app/ai/copilot.py`) answers the common questions at zero cost.
3. Each answer says which path produced it (`source`).

---

## Honest accuracy numbers

Get a backtested accuracy figure for any blood group:

```
GET /api/blood/forecast/{blood_group}/accuracy
```

This trains on all-but-the-last-14-days, forecasts the held-out window, and
returns MAPE against actuals. In testing on the seeded data this came back
~81% for O+.

---

## Limitations and next steps

- **Synthetic data only so far.** Forecast accuracy (~81% for O+ on the seeded data) needs to be re-measured on a real hospital's history.
- **No HMS / HL7-FHIR integration.** Data comes in through CSV import; a live integration layer is future work.
- **No automated tests or CI yet,** and no container or monitoring setup. These are needed before a real pilot.
- **Single models.** The planned ARIMA + XGBoost ensemble for medicine demand is not built; ARIMA is the baseline.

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
