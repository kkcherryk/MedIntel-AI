from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.core.database import Base, SessionLocal, engine
from app.models.models import Hospital
from app.routers import (alerts, auth, beds, blood, compliance, copilot,
                          executive, hospital, medicine, patients, payment,
                          recommendations, revenue, subscription, upload)
from app.services.demo_refresh import refresh_demo_dates
from app.services.plan_seed import seed_plans
from app.services.seed_data import seed
from app.services.demo import get_demo_hospital, lock_demo_passwords

Base.metadata.create_all(bind=engine)

app = FastAPI(title=settings.APP_NAME, version="0.1.0",
              description="Healthcare Business Intelligence Platform - MSME Hackathon prototype")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,  # set via ALLOWED_ORIGINS env var
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(patients.router)
app.include_router(beds.router)
app.include_router(blood.router)
app.include_router(medicine.router)
app.include_router(revenue.router)
app.include_router(copilot.router)
app.include_router(alerts.router)
app.include_router(compliance.router)
app.include_router(upload.router)
app.include_router(hospital.router)
app.include_router(subscription.router)
app.include_router(payment.router)
app.include_router(executive.router)
app.include_router(recommendations.router)


@app.on_event("startup")
def auto_seed_if_empty():
    """On platforms without persistent disk (e.g. Render free tier), the SQLite
    file resets on every restart. Rather than boot to an empty, broken-looking
    demo, auto-seed the default demo hospital if nothing exists yet."""
    db = SessionLocal()
    try:
        seed_plans(db)  # always keep the 3 plans up to date, even on restarts

        # The demo hospital is only created when SEED_DEMO=true.
        if settings.SEED_DEMO and get_demo_hospital(db) is None:
            seed(db, hospital_name="Demo Hospital")
        else:
            # Seeded data ends on the day it was generated - roll it forward
            # so "last 30 days" dashboards and forecasts stay meaningful.
            # (Only ever touches the demo hospital; a no-op if there is none.)
            refresh_demo_dates(db)
        # Demo users never keep a known password; visitors use the demo button.
        lock_demo_passwords(db)

        # Backfill: any hospital that already existed before subscriptions
        # were added (e.g. your live Render DB) won't have a Subscription
        # row yet. Give those the full Enterprise plan rather than silently
        # locking existing demo hospitals out of features they used to see.
        from app.models.models import Plan, Subscription
        enterprise = db.query(Plan).filter(Plan.key == "enterprise").first()
        if enterprise:
            hospitals_without_sub = (
                db.query(Hospital)
                .outerjoin(Subscription, Subscription.hospital_id == Hospital.id)
                .filter(Subscription.id.is_(None))
                .all()
            )
            for h in hospitals_without_sub:
                db.add(Subscription(hospital_id=h.id, plan_id=enterprise.id, status="active"))
            if hospitals_without_sub:
                db.commit()
    finally:
        db.close()


@app.get("/api/health")
def health():
    return {"status": "ok", "app": settings.APP_NAME,
             "alerts_live": settings.alerts_live, "email_live": settings.email_live}