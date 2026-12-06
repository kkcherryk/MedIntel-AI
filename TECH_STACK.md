# MedIntel AI — Complete Technology Stack & Technical Architecture Reference

**MedIntel AI** is a production-grade, multi-tenant Healthcare Business Intelligence, Barcode Scanner, and AI Copilot platform. It bridges frontline clinical operations (pharma scanning, blood bank tracking, bed capacity) with executive intelligence (composite health scores, predictive forecasting, automated recommendations, and natural language copilot).

---

## 1. High-Level Technology Matrix

| Layer | Primary Technology | Version / Specification | Purpose / Role |
| :--- | :--- | :--- | :--- |
| **Frontend Framework** | React | `^19.2.7` | Reactive UI component tree, hooks, contexts |
| **Build Tool & Bundler** | Vite | `^8.1.1` | Ultra-fast HMR, ES module bundling, asset pipeline |
| **CSS & Styling** | Tailwind CSS + PostCSS | `^3.4.19` | Utility-first responsive design, modern dark/light styling |
| **Data Visualization** | Recharts | `^3.10.0` | Responsive SVG charts (Area, Bar, Line, Composed, Pie) |
| **Routing** | React Router DOM | `^7.18.1` | Declarative client-side routing, protected routes, nested layouts |
| **HTTP Client** | Axios | `^1.18.1` | REST API communication, JWT bearer token interceptors |
| **Frontend Code Quality** | Oxlint | `^1.71.0` | High-performance Rust-based JavaScript/React linter |
| **Backend Framework** | FastAPI | `>=0.110` | High-throughput asynchronous Python ASGI web framework |
| **ASGI Server** | Uvicorn | `>=0.29 [standard]` | Production ASGI server with uvloop and httptools |
| **ORM / Data Layer** | SQLAlchemy | `>=2.0` | Type-annotated SQL toolkit, relation mapping, multi-tenancy |
| **Data Validation** | Pydantic & Pydantic-Settings | `>=2.6` / `>=2.2` | Strict data schema validation, settings/env configuration |
| **Primary Database (Dev)** | SQLite | Built-in | Zero-config embedded relational database (`medintel.db`) |
| **Primary Database (Prod)**| PostgreSQL (psycopg3) | `>=15` compatible | Cloud-ready relational storage with row-level tenant indexing |
| **AI — Blood Forecasting** | Meta / Facebook Prophet | `>=1.1` | Additive time-series modeling (weekly/yearly seasonality, 80% CI) |
| **AI — Medicine Forecasting**| Statsmodels ARIMA | `>=0.14` | Autoregressive Integrated Moving Average (ARIMA 2,1,2 / 1,0,0) |
| **AI — Anomaly Detection** | Scikit-Learn | `>=1.4` | `IsolationForest` (contamination=0.05) for consumption spikes |
| **AI — Data Processing** | Pandas & NumPy | `>=2.2` / `>=1.26` | Time-series aggregation, rolling statistics, CSV parsing |
| **AI — LLM Copilot** | Groq Python SDK | `>=0.13` | LLaMA 3.3 70B (`llama-3.3-70b-versatile`) tool-use engine |
| **Authentication (Native)**| Python-Jose + Passlib[bcrypt] | `>=3.3` / `4.0.1` | HS256 JWT generation/verification, bcrypt salted password hashing |
| **Authentication (OAuth)** | Google Auth Python SDK | `>=2.29` | Client ID token verification for Google OAuth2 sign-in |
| **Payments & Monetization**| Razorpay Python SDK | `>=1.4` | Subscription order creation, webhook/signature verification |
| **Alerts — Messaging** | Twilio REST API | `>=9.0` | WhatsApp / SMS notifications for stockouts & anomalies |
| **Alerts — Transactional Email**| Resend HTTP API / SMTP | Port 443 HTTPS / 587 | Resend REST API for cloud bypass, fallback SMTP email |
| **Hardware Integration** | USB / Bluetooth Barcode Scanners| Web Keyboard Emulation | Keystroke interception with document focus-trapping |

---

## 2. Architectural Blueprint

```
                      ┌───────────────────────────────────────────────┐
                      │             Client Layer (Browser)            │
                      │  React 19 + Vite + Tailwind CSS + Recharts    │
                      └───────────────────────┬───────────────────────┘
                                              │ REST (JWT / Bearer Auth)
                                              ▼
┌─────────────────────────────────────────────────────────────────────────────────────────────┐
│                                FastAPI Backend Engine                                       │
├───────────────────────────────────────┬─────────────────────────────────────────────────────┤
│ Routers & API Surface:                │ Core Middleware & Infrastructure:                   │
│ • /api/auth (Login, Register, Google) │ • JWT Verification & Expiry (12h)                   │
│ • /api/executive (Dashboard & KPIs)   │ • RBAC Guard (Admin, Doctor, Pharmacy, Blood, CFO)  │
│ • /api/copilot (LLM / Rule Engine)    │ • Tenant Isolation Middleware (hospital_id scoping) │
│ • /api/medicine/scan (Stock In/Out)   │ • Subscription Feature Gates (require_feature)      │
│ • /api/blood (Stock & Prophet Forecast│ • CORS Middleware (Vercel / Local origins)          │
│ • /api/medicine (ARIMA & ABC Analysis)│ • Auto-Seeder on Startup                            │
│ • /api/compliance (NABH & Licenses)   │                                                     │
│ • /api/payment (Razorpay Checkout)    │                                                     │
│ • /api/upload (CSV Ingestion Engine)  │                                                     │
├───────────────────────────────────────┴─────────────────────────────────────────────────────┤
│ Core Domain Services & AI Engines:                                                          │
│ ┌──────────────────────┐ ┌──────────────────────┐ ┌───────────────────────────────────────┐ │
│ │  Prophet Forecaster  │ │   ARIMA Forecaster   │ │       Isolation Forest Detector       │ │
│ │ (Blood Demand 80% CI)│ │  (Medicine Stockout) │ │      (Outlier Consumption Spikes)     │ │
│ └──────────────────────┘ └──────────────────────┘ └───────────────────────────────────────┘ │
│ ┌──────────────────────┐ ┌──────────────────────┐ ┌───────────────────────────────────────┐ │
│ │   Groq LLaMA 3.3     │ │  Health Score Engine │ │         Recommendation Engine         │ │
│ │  (7 Function Tools)  │ │ (5-Pillar Composite) │ │       (Rule-based dedupe items)       │ │
│ └──────────────────────┘ └──────────────────────┘ └───────────────────────────────────────┘ │
│ ┌──────────────────────┐ ┌──────────────────────┐ ┌───────────────────────────────────────┐ │
│ │   Barcode Scanner    │ │  CSV Ingestion & ETL │ │         Omnichannel Alerts            │ │
│ │ (Atomic Transaction) │ │ (Schema Validator)   │ │  (Twilio WhatsApp / Resend Email)     │ │
│ └──────────────────────┘ └──────────────────────┘ └───────────────────────────────────────┘ │
├─────────────────────────────────────────────────────────────────────────────────────────────┤
│ Persistence Layer: SQLAlchemy 2.0 ORM                                                       │
│ • SQLite (`medintel.db`) in Dev / Single Node                                               │
│ • PostgreSQL (`postgresql+psycopg://...`) in Production                                     │
└─────────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 3. Frontend Architecture

### 3.1 Technology & Tooling
- **React 19**: Modern concurrent React architecture with declarative state and context management.
- **Vite 8**: Modern lightning-fast build tool, providing instant module updates and optimized asset chunking.
- **Tailwind CSS 3.4**: Configured with custom branding colors (`brand-50` to `brand-900`) and standard slate palettes for medical UI clarity.
- **Recharts 3.10**: Composable charting library providing smooth line interpolations, stacked area charts, custom tooltips, and bar visualizations.
- **Axios 1.18**: Pre-configured HTTP client featuring automatic bearer token attachment and central 401/402 redirect interception.

### 3.2 State Management & Contexts
1. **`AuthContext.jsx`**:
   - Manages user session tokens, active hospital profiles, user roles (`admin`, `doctor`, `cfo`, `pharmacy_manager`, `blood_bank_manager`), and logout flows.
   - Synchronizes credentials with `localStorage` (`medintel_token` and `medintel_user`).
2. **`PlanContext.jsx`**:
   - Fetches active hospital plan status and unlocked feature sets (`hasFeature(...)`).
   - Automatically directs restricted feature attempts to the pricing/upgrade page.

### 3.3 Page Modules
- **`Overview.jsx`**: Consolidated operational dashboard displaying real-time patient admissions, bed load, revenue, and inventory statuses.
- **`Executive.jsx`**: Executive Command Center showing the 0-100 Composite Hospital Health Score, 30-day score history, automated AI recommendations, and MTD financial KPIs.
- **`MedicineScan.jsx`**: High-speed point-of-sale style barcode scanner interface for physical stock-in (receiving) and stock-out (dispensing).
- **`Blood.jsx`**: Real-time blood units inventory by group (O+, O-, A+, A-, B+, B-, AB+, AB-), Prophet 7-day forecast graph, and backtested MAPE accuracy analyzer.
- **`Medicine.jsx`**: Pharma inventory table, ABC analysis categorization, ARIMA consumption projections, and near-expiry alerts.
- **`Beds.jsx`**: Department-wise bed occupancy breakdown (ICU, Surgery, General Medicine, etc.) and opportunity cost estimation of vacant beds.
- **`Patients.jsx`**: Patient demographics, age/gender distributions, length-of-stay tracking, and readmission rates.
- **`Revenue.jsx`**: Department-wise revenue share, payment mode distribution (UPI, Insurance, Cash, Card), and daily transaction trends.
- **`Compliance.jsx`**: NABH & NABL statutory checklist tracking, inspection notes, and mandatory license validity monitor.
- **`DataImport.jsx`**: CSV drag-and-drop importer with schema validation preview and replace/append import modes.
- **`Pricing.jsx` & `Billing.jsx`**: Tiered SaaS plan selector with integrated Razorpay modal checkout and historical invoice generator.
- **`Login.jsx`**: Dual-mode authentication (password credentials or Google One-Tap / OAuth sign-in) with one-click demo role switcher.

---

## 4. Backend Architecture

### 4.1 Framework & API Design
- **FastAPI**: Fully asynchronous routing with automatic OpenAPI / Swagger documentation (`/docs`) and JSON schema validation.
- **Modular Routers**:
  - `auth.py`: Token issuance, user registration, Google OAuth validation, and role assignment.
  - `executive.py`: Aggregated command-center payload compiling Health Score, KPIs, revenue trends, alerts, and expiring licenses.
  - `copilot.py`: Natural language query router directing prompts to Groq LLaMA 3.3 or falling back to the rule-based matcher.
  - `medicine.py`: Medicine inventory, ABC analysis, ARIMA forecasts, and barcode scan handlers.
  - `blood.py`: Blood inventory levels, Prophet forecasts, and historical backtest metrics.
  - `beds.py`: Departmental bed occupancy and revenue loss calculations.
  - `patients.py`: Patient admission statistics, demographic aggregates, and disease proxies.
  - `revenue.py`: Financial aggregation by timeframe, department, and payment modality.
  - `compliance.py`: NABH/NABL checklist state mutations and license expiry timelines.
  - `alerts.py`: Alert dispatch queries, real-time threshold scans, and alert logs.
  - `subscription.py`: Hospital plan tiers and entitlement permissions.
  - `payment.py`: Razorpay order generation and cryptographic HMAC-SHA256 signature verification.
  - `upload.py`: Multipart file parsing, CSV header validation, and bulk database ingestion.
  - `hospital.py`: Hospital profile management and alert recipient configurations (phone/email).

### 4.2 Security & Multi-Tenancy Architecture
- **Tenant Isolation**: Every database table contains a mandatory `hospital_id` foreign key. All queries are strictly scoped to `user.hospital_id`, guaranteeing multi-tenant data privacy.
- **JWT Cryptography**: Tokens signed using `HS256` with configurable secrets and 12-hour expiry windows.
- **Password Protection**: Passwords salted and hashed with `bcrypt` via Passlib.
- **OAuth 2.0 Identity Federation**: Integrates `google-auth` to verify Google-signed JWT IDs directly against Google's public keys.
- **Role-Based Access Control (RBAC)**: Fine-grained decorators (`require_role`) and feature access guards (`require_feature`).

---

## 5. Artificial Intelligence & Algorithmic Engines

### 5.1 Blood Demand Forecasting (Meta Prophet)
- **Model**: Additive non-linear regression model with weekly seasonality, 80% uncertainty confidence intervals, and changepoint flexibility (`changepoint_prior_scale=0.2`).
- **Input Data**: 545+ days of daily consumption history per blood group (`DailyConsumption`).
- **Output**: 7-day forward horizon predicting units needed, upper/lower bounds, and backtested MAPE (Mean Absolute Percentage Error) validation (e.g., ~81% accuracy on O+ blood).

### 5.2 Medicine Demand Forecasting (Statsmodels ARIMA)
- **Model**: Auto-Regressive Integrated Moving Average (`ARIMA(2,1,2)` with fallback to `ARIMA(1,0,0)`).
- **Execution**: Fits time-series curves over daily consumption to predict drug depletion rates up to 30 days ahead, allowing optimal reorder scheduling.

### 5.3 Anomaly & Outlier Detection (Scikit-Learn Isolation Forest)
- **Model**: `IsolationForest` configured with `contamination=0.05` and lookback window of 90 days.
- **Objective**: Flags abnormal, statistically significant consumption spikes (e.g. potential theft, unreported mass casualty surge, or recording errors).

### 5.4 Dual-Engine AI Copilot
1. **Engine A: Groq LLaMA 3.3 70B (`llama-3.3-70b-versatile`)**:
   - Executes OpenAI-compatible function calling over 7 hospital operational tools:
     - `get_patient_count`: Live patient headcounts.
     - `get_medicine_expiry`: Batches expiring within $N$ days.
     - `get_blood_forecast`: Prophet demand predictions.
     - `get_blood_stock`: Available units by blood group.
     - `get_revenue_summary`: Historical revenue breakdown by department.
     - `get_bed_occupancy`: Real-time bed occupancy status.
     - `get_department_load`: Department patient volumes as disease trend proxies.
   - Preserves multi-turn dialogue memory via `ChatMessage` persistence in database.
   - Multilingual support natively responding in English, Hindi, Tamil, Telugu, Bengali, Marathi, and Hinglish.
2. **Engine B: Fast-Path Rule-Based Matcher**:
   - High-throughput regex intent parser that converts natural language queries directly into deterministic SQL queries with zero latency, zero external API dependencies, and zero cost.

### 5.5 Hospital Health Score Engine
- Evaluates overall hospital performance across a single 0-100 composite index calculated from 5 weighted pillars:
  $$\text{Health Score} = 0.25(\text{Financial}) + 0.25(\text{Operational}) + 0.20(\text{Inventory}) + 0.15(\text{Compliance}) + 0.15(\text{Quality})$$
  - **Financial (25%)**: 30-day revenue momentum vs. prior 30-day baseline.
  - **Operational (25%)**: Bed occupancy adherence to the healthy 70%–90% target band.
  - **Inventory (20%)**: Penalties for critical blood stockouts (<500ml) and near-expiry drugs.
  - **Compliance (15%)**: Ratio of completed NABH/NABL checklist requirements.
  - **Patient Care Quality (15%)**: Readmission rate penalties (<5% optimal).
- Saves daily snapshots in `HealthScoreSnapshot` for longitudinal health tracking.

### 5.6 Automated Recommendation Engine
- Generates proactive, actionable recommendations using deduplication keys (`dedupe_key`):
  - Medicine Near-Expiry: Identifies value at risk and recommends priority dispensing.
  - Blood Shortage: Identifies stock under 1 unit and triggers restock orders.
  - Bed Overcrowding: Detects departments exceeding 95% occupancy.
  - Statutory License Expiry: Warns of upcoming license expirations within 21 days.
  - Revenue Declines: Flags >15% drops in 30-day departmental revenue.

---

## 6. Hardware Barcode Scanner Architecture

- **Operating Principle**: Hardware barcode scanners (USB / Bluetooth / 2.4G wireless) act as Human Interface Devices (HID keyboards). When a barcode is read, the hardware sends the encoded characters at high speed followed by an `Enter` keystroke.
- **Implementation Mechanism**:
  1. **Focus Trapping**: `MedicineScan.jsx` binds a global document click listener that continually forces keyboard focus back to the hidden barcode input field.
  2. **Fast Ingestion**: Catches the scan string on `onKeyDown` (listening for `Enter`).
  3. **Atomic Stock Updates**:
     - Sends scan to `/api/medicine/scan/stock-in` or `/api/medicine/scan/stock-out`.
     - Atomically writes a new row into `MedicineTransaction` while updating `MedicineInventory.quantity` in a single database transaction.
  4. **Dynamic Onboarding**: If an unknown barcode is scanned during stock-in, the UI immediately switches to a registration card prompting for Medicine Name, Batch Number, Expiry Date, and Unit Price, instantly adding it to the hospital catalog.

---

## 7. Database Entity-Relationship (Schema)

The platform utilizes 14 relational tables managed through SQLAlchemy ORM:

```
┌──────────────────┐       ┌────────────────────────┐       ┌──────────────────────┐
│    Hospitals     │1     *│         Users          │       │        Plans         │
│──────────────────│───────│────────────────────────│       │──────────────────────│
│ id (PK)          │       │ id (PK)                │       │ id (PK)              │
│ name             │       │ hospital_id (FK)       │       │ key                  │
│ alert_phone      │       │ email, password_hash   │       │ name                 │
│ alert_email      │       │ oauth_provider, role   │       │ price_inr_per_month  │
└────────┬─────────┘       └────────────────────────┘       │ features             │
         │                                                  └──────────┬───────────┘
         │1                                                            │1
         ├─────────────────────────────────────────────┐               │
         │*                                            │*              │*
┌────────┴─────────┐       ┌────────────────────────┐┌─┴───────────────┴──────┐
│     Patients     │1     *│   DailyConsumption     ││     Subscriptions    │
│──────────────────│───────│────────────────────────││──────────────────────│
│ patient_id (PK)  │       │ id (PK), hospital_id   ││ id (PK), hospital_id │
│ hospital_id (FK) │       │ date, metric_type      ││ plan_id (FK), status │
│ name, age, etc.  │       │ item_key, quantity     │└──────────────────────┘
└────────┬─────────┘       └────────────────────────┘
         │1
         │*
┌────────┴─────────┐       ┌────────────────────────┐       ┌──────────────────────┐
│    Admissions    │1     *│  RevenueTransactions   │       │       Payments       │
│──────────────────│───────│────────────────────────│       │──────────────────────│
│ admission_id(PK) │       │ transaction_id (PK)    │       │ id (PK), hospital_id │
│ patient_id (FK)  │       │ admission_id (FK)      │       │ razorpay_order_id    │
│ hospital_id (FK) │       │ amount, service_type   │       │ razorpay_payment_id  │
│ department, bed  │       │ department, date       │       │ status, amount_inr   │
└──────────────────┘       └────────────────────────┘       └──────────────────────┘

┌────────────────────────┐ ┌────────────────────────┐ ┌────────────────────────┐
│   MedicineInventory    │ │  MedicineTransaction   │ │    BloodInventory      │
│────────────────────────│ │────────────────────────│ │────────────────────────│
│ medicine_id (PK)       │1│ id (PK)                │ │ blood_id (PK)          │
│ hospital_id (FK)       │ │ hospital_id (FK)       │ │ hospital_id (FK)       │
│ barcode (indexed)      │─┼─medicine_id (FK)       │ │ blood_group (indexed)  │
│ quantity, expiry_date  │*│ transaction_type       │ │ quantity_ml, status    │
└────────────────────────┘ └────────────────────────┘ └────────────────────────┘

┌────────────────────────┐ ┌────────────────────────┐ ┌────────────────────────┐
│  ComplianceChecklist   │ │     LicenseRecords     │ │     Recommendations    │
│────────────────────────│ │────────────────────────│ │────────────────────────│
│ id (PK), hospital_id   │ │ id (PK), hospital_id   │ │ id (PK), hospital_id   │
│ standard (NABH/NABL)   │ │ license_type           │ │ dedupe_key (indexed)   │
│ category, status       │ │ expiry_date, status    │ │ category, urgency, txt │
└────────────────────────┘ └────────────────────────┘ └────────────────────────┘

┌────────────────────────┐ ┌────────────────────────┐ ┌────────────────────────┐
│         Alerts         │ │      ChatMessages      │ │  HealthScoreSnapshots  │
│────────────────────────│ │────────────────────────│ │────────────────────────│
│ id (PK), hospital_id   │ │ id (PK), hospital_id   │ │ id (PK), hospital_id   │
│ alert_type, severity   │ │ session_id, role       │ │ snapshot_date          │
│ message, channel       │ │ content, created_at    │ │ overall_score, subs    │
└────────────────────────┘ └────────────────────────┘ └────────────────────────┘
```

---

## 8. Deployment & Environment Configuration

### 8.1 Backend Configuration (`backend/.env`)
```ini
# Core Configuration
APP_NAME=MedIntel AI
ENV=production
DATABASE_URL=sqlite:///./medintel.db
# For PostgreSQL: postgresql+psycopg://username:password@hostname:5432/medintel

# Security
JWT_SECRET=super_secret_openssl_rand_hex_32
JWT_ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=720

# Google OAuth 2.0 (Identity Federation)
GOOGLE_CLIENT_ID=your-google-oauth-client-id.apps.googleusercontent.com

# Razorpay Payment Gateway
RAZORPAY_KEY_ID=rzp_test_YourKeyId
RAZORPAY_KEY_SECRET=YourRazorpaySecret

# Groq LLM Copilot (Free Tier / LLaMA 3.3 70B)
GROQ_API_KEY=gsk_your_groq_api_key_here

# Alerts (WhatsApp via Twilio)
TWILIO_ACCOUNT_SID=AC_your_twilio_sid
TWILIO_AUTH_TOKEN=your_twilio_auth_token
TWILIO_WHATSAPP_FROM=whatsapp:+14155238886

# Alerts (Transactional Email via Resend HTTPS or SMTP)
RESEND_API_KEY=re_your_resend_api_key
RESEND_FROM_EMAIL=MedIntel AI <alerts@resend.dev>
SMTP_HOST=
SMTP_PORT=587
SMTP_USER=
SMTP_PASSWORD=

# CORS Allowed Origins
ALLOWED_ORIGINS=http://localhost:5173,http://localhost:3000,https://medintel-ai-six.vercel.app
```

### 8.2 Frontend Configuration (`frontend/.env`)
```ini
VITE_API_BASE=http://localhost:8000
VITE_GOOGLE_CLIENT_ID=your-google-oauth-client-id.apps.googleusercontent.com
```

---

## 9. Quick Start Commands

### Backend Initialization
```bash
cd backend
# Create virtual environment
python -m venv venv
# On Windows:
.\venv\Scripts\activate
# On Linux/macOS:
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Seed 18 months of historical clinical data & default demo accounts
python seed.py

# Launch FastAPI ASGI server
uvicorn app.main:app --reload --port 8000
```
*API documentation available at `http://localhost:8000/docs`.*

### Frontend Initialization
```bash
cd frontend
# Install node dependencies
npm install

# Run Vite development server
npm run dev
```
*Web dashboard available at `http://localhost:5173`.*

---

## 10. Demo Hospital (one-click, read-only)

Enabled with `SEED_DEMO=true`; off by default. Demo users have random passwords and are
opened with one click from "Try the demo" (`POST /api/auth/demo`). The demo is read-only.

| Demo role | Unlocked Capabilities |
| :--- | :--- |
| **Hospital Administrator** (`admin`) | Every dashboard, configuration views, billing and imports (read-only) |
| **Pharmacy Manager** (`pharmacy_manager`) | Medicine inventory, barcode scanner, ARIMA forecasts, ABC analysis |
| **Blood Bank Manager** (`blood_bank_manager`) | Blood bank stock, Prophet demand predictions, accuracy analyzer |
| **Chief Financial Officer** (`cfo`) | Revenue analytics, department trends, bed loss calculations, pricing |
