"""
Central configuration. All values are overridable via environment variables
or a .env file, so moving from local SQLite -> production Postgres, or from
log-mode alerts -> real Twilio/SMTP sends, is a config change, not a code
change.
"""
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    APP_NAME: str = "MedIntel AI"
    ENV: str = "development"

    # Built-in "Demo Hospital" with 18 months of sample data. Off by default so a
    # production server never fills up with fake data; turn it on for local
    # development and for a public demo server (SEED_DEMO=true).
    SEED_DEMO: bool = False

    # Database: swap to postgresql+psycopg://user:pass@host/db for production
    DATABASE_URL: str = "sqlite:///./medintel.db"

    # Auth
    JWT_SECRET: str = "CHANGE_ME_IN_PRODUCTION_use_openssl_rand_hex_32"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 12  # 12 hours

    # Google OAuth Sign-In. Get this from https://console.cloud.google.com
    # -> APIs & Services -> Credentials -> OAuth 2.0 Client ID (Web application).
    # Must match VITE_GOOGLE_CLIENT_ID on the frontend - they're the same value.
    GOOGLE_CLIENT_ID: str = ""

    # Razorpay payments. Get test-mode keys from https://dashboard.razorpay.com
    # -> Settings -> API Keys -> Generate Test Key. Leave blank to run in a
    # "payments not configured" state (Pricing page falls back to the manual
    # set-plan endpoint used during Sprint 1).
    RAZORPAY_KEY_ID: str = ""
    RAZORPAY_KEY_SECRET: str = ""

    @property
    def payments_live(self) -> bool:
        return bool(self.RAZORPAY_KEY_ID and self.RAZORPAY_KEY_SECRET)

    # Groq API key for the LLM-powered Copilot (Sprint 4) - genuinely free
    # tier, no credit card needed. Get one at https://console.groq.com ->
    # API Keys. Leave blank and the Copilot automatically falls back to the
    # original rule-based intent matcher from app/ai/copilot.py.
    GROQ_API_KEY: str = ""

    @property
    def copilot_llm_live(self) -> bool:
        return bool(self.GROQ_API_KEY)

    # Alerts - Twilio (WhatsApp/SMS). Leave blank to run in log-mode.
    TWILIO_ACCOUNT_SID: str = ""
    TWILIO_AUTH_TOKEN: str = ""
    TWILIO_WHATSAPP_FROM: str = ""  # e.g. "whatsapp:+14155238886"

    # Alerts - Email (SMTP). Leave blank to run in log-mode.
    # NOTE: Render's free tier blocks outbound port 587, so SMTP will not
    # work there. Kept here as a fallback for self-hosted/paid environments.
    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM_EMAIL: str = ""

    # Alerts - Email (Resend HTTP API). Preferred provider: uses HTTPS (443),
    # same as the already-working Twilio calls, so it is NOT blocked on
    # Render's free tier. Get a free API key at https://resend.com
    RESEND_API_KEY: str = ""
    RESEND_FROM_EMAIL: str = "MedIntel AI <alerts@resend.dev>"  # resend.dev works with no domain setup

    # CORS - comma-separated list of allowed frontend origins. Defaults cover
    # local dev + your live Vercel URL. Override via env var if your Vercel
    # URL changes or you add a custom domain.
    ALLOWED_ORIGINS: str = "http://localhost:5173,http://localhost:3000,https://medintel-ai-six.vercel.app"

    @property
    def cors_origins(self) -> list[str]:
        return [o.strip() for o in self.ALLOWED_ORIGINS.split(",") if o.strip()]

    # AI model thresholds
    BLOOD_LOW_STOCK_DAYS: int = 7      # alert if forecasted demand exceeds stock within N days
    MEDICINE_EXPIRY_ALERT_DAYS: int = 30

    @property
    def alerts_live(self) -> bool:
        return bool(self.TWILIO_ACCOUNT_SID and self.TWILIO_AUTH_TOKEN)

    @property
    def email_live(self) -> bool:
        return bool(self.RESEND_API_KEY) or bool(self.SMTP_HOST and self.SMTP_USER)

    @property
    def email_provider(self) -> str:
        if self.RESEND_API_KEY:
            return "resend"
        if self.SMTP_HOST and self.SMTP_USER:
            return "smtp"
        return "log"


settings = Settings()
