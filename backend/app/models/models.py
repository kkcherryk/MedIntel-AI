import enum
from datetime import datetime

from sqlalchemy import (Boolean, Column, Date, DateTime, Enum, Float,
                         ForeignKey, Integer, String, Text)
from sqlalchemy.orm import relationship

from app.core.database import Base


class UserRole(str, enum.Enum):
    admin = "admin"
    pharmacy_manager = "pharmacy_manager"
    blood_bank_manager = "blood_bank_manager"
    cfo = "cfo"
    doctor = "doctor"

class Hospital(Base):
    __tablename__ = "hospitals"
    id = Column(Integer, primary_key=True)
    name = Column(String(150), unique=True, nullable=False)
    alert_phone = Column(String(20), nullable=True)   # e.g. +919876543210, for WhatsApp alerts
    alert_email = Column(String(120), nullable=True)   # for email alerts
    created_at = Column(DateTime, default=datetime.utcnow)


class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True)
    hospital_id = Column(Integer, ForeignKey("hospitals.id"), nullable=False)
    name = Column(String(100), nullable=False)
    email = Column(String(120), unique=True, nullable=False, index=True)
    hashed_password = Column(String(255), nullable=True)  # nullable: OAuth-only users have no password
    oauth_provider = Column(String(20), nullable=True)     # "google", or None for email/password accounts
    oauth_id = Column(String(255), nullable=True, index=True)  # Google's stable "sub" claim
    role = Column(Enum(UserRole), default=UserRole.admin, nullable=False)
    hospital_name = Column(String(150), default="Demo Hospital")
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)


class Patient(Base):
    __tablename__ = "patients"
    patient_id = Column(Integer, primary_key=True)
    hospital_id = Column(Integer, ForeignKey("hospitals.id"), nullable=False, index=True)
    name = Column(String(100))
    age = Column(Integer)
    gender = Column(String(10))
    contact = Column(String(15))
    address = Column(Text)
    blood_group = Column(String(5))
    registration_date = Column(Date)

    admissions = relationship("Admission", back_populates="patient")


class Admission(Base):
    __tablename__ = "admissions"
    admission_id = Column(Integer, primary_key=True)
    hospital_id = Column(Integer, ForeignKey("hospitals.id"), nullable=False, index=True)
    patient_id = Column(Integer, ForeignKey("patients.patient_id"))
    admission_date = Column(DateTime)
    discharge_date = Column(DateTime, nullable=True)
    department = Column(String(50))
    bed_number = Column(String(10))
    total_cost = Column(Float)
    insurance_claimed = Column(Boolean, default=False)
    readmission = Column(Boolean, default=False)

    patient = relationship("Patient", back_populates="admissions")
    transactions = relationship("RevenueTransaction", back_populates="admission")


class BloodInventory(Base):
    __tablename__ = "blood_inventory"
    blood_id = Column(Integer, primary_key=True)
    hospital_id = Column(Integer, ForeignKey("hospitals.id"), nullable=False, index=True)
    blood_group = Column(String(5), index=True)
    quantity_ml = Column(Integer)
    collection_date = Column(Date)
    expiry_date = Column(Date, index=True)
    donor_id = Column(Integer, nullable=True)
    status = Column(String(20), default="Available")  # Available/Used/Expired


class MedicineInventory(Base):
    __tablename__ = "medicine_inventory"
    medicine_id = Column(Integer, primary_key=True)
    hospital_id = Column(Integer, ForeignKey("hospitals.id"), nullable=False, index=True)
    medicine_name = Column(String(100), index=True)
    batch_number = Column(String(50))
    quantity = Column(Integer)
    unit_price = Column(Float)
    expiry_date = Column(Date, index=True)
    vendor_id = Column(Integer, nullable=True)
    reorder_level = Column(Integer, default=20)
    barcode = Column(String(50), nullable=True, index=True)  # scanned barcode, links physical stock to this batch


class MedicineTransaction(Base):
    """Every stock movement event - a bulk delivery scanned in, or a unit
    scanned out when dispensed to a patient. MedicineInventory.quantity is
    always updated alongside these, never edited on its own, so the number
    on screen always matches a real, auditable movement history."""
    __tablename__ = "medicine_transactions"
    id = Column(Integer, primary_key=True)
    hospital_id = Column(Integer, ForeignKey("hospitals.id"), nullable=False, index=True)
    medicine_id = Column(Integer, ForeignKey("medicine_inventory.medicine_id"), nullable=False, index=True)
    transaction_type = Column(String(10), nullable=False)  # "stock_in" or "stock_out"
    quantity = Column(Integer, nullable=False)
    barcode_scanned = Column(String(50), nullable=True)
    created_by_user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)


class RevenueTransaction(Base):
    __tablename__ = "revenue_transactions"
    transaction_id = Column(Integer, primary_key=True)
    hospital_id = Column(Integer, ForeignKey("hospitals.id"), nullable=False, index=True)
    admission_id = Column(Integer, ForeignKey("admissions.admission_id"), nullable=True)
    service_type = Column(String(50))  # OPD/IPD/Diagnostics/Surgery/Pharmacy
    department = Column(String(50))
    amount = Column(Float)
    payment_mode = Column(String(20))
    transaction_date = Column(DateTime)

    admission = relationship("Admission", back_populates="transactions")


class DailyConsumption(Base):
    """Daily aggregated usage, used as the time series AI models train on."""
    __tablename__ = "daily_consumption"
    id = Column(Integer, primary_key=True)
    hospital_id = Column(Integer, ForeignKey("hospitals.id"), nullable=False, index=True)
    date = Column(Date, index=True)
    metric_type = Column(String(30))   # 'blood' or 'medicine'
    item_key = Column(String(50))      # blood group e.g. 'O+', or medicine_name
    quantity_used = Column(Float)


class Alert(Base):
    __tablename__ = "alerts"
    id = Column(Integer, primary_key=True)
    hospital_id = Column(Integer, ForeignKey("hospitals.id"), nullable=False, index=True)
    alert_type = Column(String(50))     # blood_low_stock / medicine_expiry / anomaly / bed_capacity
    severity = Column(String(20), default="info")  # info/warning/critical
    message = Column(Text)
    channel = Column(String(20), default="log")    # log/whatsapp/email
    sent_status = Column(String(20), default="pending")
    created_at = Column(DateTime, default=datetime.utcnow)

class ComplianceChecklistItem(Base):
    __tablename__ = "compliance_checklist"
    id = Column(Integer, primary_key=True)
    hospital_id = Column(Integer, ForeignKey("hospitals.id"), nullable=False, index=True)
    standard = Column(String(20))       # NABH / NABL / Fire Safety / Biomedical Waste / PCPNDT
    category = Column(String(100))      # e.g. "Patient Rights", "Infection Control"
    item = Column(Text)                 # the actual checklist requirement
    status = Column(String(20), default="pending")  # pending / compliant / non_compliant
    last_reviewed = Column(Date, nullable=True)
    notes = Column(Text, nullable=True)


class Plan(Base):
    """A subscription tier. Seeded once at startup (Starter/Professional/
    Enterprise) - see app/services/plan_seed.py. `features` lists the
    module keys this plan unlocks; `"*"` means everything."""
    __tablename__ = "plans"
    id = Column(Integer, primary_key=True)
    key = Column(String(30), unique=True, nullable=False)   # "starter" / "professional" / "enterprise"
    name = Column(String(50), nullable=False)                # display name
    price_inr_per_month = Column(Integer, default=0)
    features = Column(Text)   # comma-separated module keys, e.g. "patients,beds,revenue" or "*"


class Subscription(Base):
    """Links a Hospital to a Plan. One active subscription per hospital.
    Payment integration (Sprint 2) will update `status` via a webhook;
    for now it can also be set manually by an admin."""
    __tablename__ = "subscriptions"
    id = Column(Integer, primary_key=True)
    hospital_id = Column(Integer, ForeignKey("hospitals.id"), nullable=False, unique=True, index=True)
    plan_id = Column(Integer, ForeignKey("plans.id"), nullable=False)
    status = Column(String(20), default="active")   # active / expired / cancelled
    start_date = Column(DateTime, default=datetime.utcnow)
    end_date = Column(DateTime, nullable=True)
    auto_renew = Column(Boolean, default=True)

    plan = relationship("Plan")


class ChatMessage(Base):
    """Copilot conversation memory. One row per turn (user question or
    assistant answer), grouped by session_id so follow-ups like "what about
    last month?" have context. Sessions aren't tied to a login session -
    the frontend generates a fresh session_id per Copilot drawer open."""
    __tablename__ = "chat_messages"
    id = Column(Integer, primary_key=True)
    hospital_id = Column(Integer, ForeignKey("hospitals.id"), nullable=False, index=True)
    session_id = Column(String(50), nullable=False, index=True)
    role = Column(String(20), nullable=False)  # "user" or "assistant"
    content = Column(Text, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)


class Recommendation(Base):
    """AI-generated action items from app/services/recommendation_engine.py.
    Re-generated (upserted by a stable `dedupe_key`) each time the Executive
    Dashboard loads, so a dismissed item won't reappear until it's genuinely
    a new/changed situation."""
    __tablename__ = "recommendations"
    id = Column(Integer, primary_key=True)
    hospital_id = Column(Integer, ForeignKey("hospitals.id"), nullable=False, index=True)
    dedupe_key = Column(String(120), nullable=False, index=True)  # e.g. "medicine_expiry_batch_42"
    category = Column(String(30))    # cost_optimization / revenue_opportunity / risk_alert / operational / compliance
    urgency = Column(String(20), default="medium")  # low / medium / high
    text = Column(Text, nullable=False)
    status = Column(String(20), default="active")  # active / dismissed / done
    created_at = Column(DateTime, default=datetime.utcnow)


class HealthScoreSnapshot(Base):
    """One row per hospital per day, written by app/services/health_score.py
    whenever the Executive Dashboard is viewed (upsert - viewing the
    dashboard multiple times in one day just updates today's row).
    Powers the historical trend chart on the Executive Dashboard."""
    __tablename__ = "health_score_snapshots"
    id = Column(Integer, primary_key=True)
    hospital_id = Column(Integer, ForeignKey("hospitals.id"), nullable=False, index=True)
    snapshot_date = Column(Date, nullable=False, index=True)
    overall_score = Column(Integer, nullable=False)
    sub_scores = Column(Text)  # JSON string: {"financial": 80, "operational": 65, ...}
    created_at = Column(DateTime, default=datetime.utcnow)


class Payment(Base):
    """One row per completed/attempted checkout. Populated by
    app/routers/payment.py after Razorpay's signature is verified.
    Kept separate from Subscription so a hospital's full payment history
    survives plan changes."""
    __tablename__ = "payments"
    id = Column(Integer, primary_key=True)
    hospital_id = Column(Integer, ForeignKey("hospitals.id"), nullable=False, index=True)
    plan_id = Column(Integer, ForeignKey("plans.id"), nullable=False)
    razorpay_order_id = Column(String(100), nullable=False, index=True)
    razorpay_payment_id = Column(String(100), nullable=True)
    amount_inr = Column(Integer, nullable=False)
    status = Column(String(20), default="created")  # created / paid / failed
    created_at = Column(DateTime, default=datetime.utcnow)

    plan = relationship("Plan")


class LicenseRecord(Base):
    __tablename__ = "license_records"
    id = Column(Integer, primary_key=True)
    hospital_id = Column(Integer, ForeignKey("hospitals.id"), nullable=False, index=True)
    license_type = Column(String(100))       # Drug License, Fire NOC, Biomedical Waste Authorization, etc.
    license_number = Column(String(100))
    issuing_authority = Column(String(150))
    issue_date = Column(Date)
    expiry_date = Column(Date, index=True)
    status = Column(String(20), default="active")   # active / expired / renewal_pending


class OnboardingStep(Base):
    """A "Get started" step an admin ticked by hand (e.g. "we don't run a
    blood bank"), so it counts as done even without uploaded data."""
    __tablename__ = "onboarding_steps"
    id = Column(Integer, primary_key=True)
    hospital_id = Column(Integer, ForeignKey("hospitals.id"), nullable=False, index=True)
    step = Column(String(40), nullable=False)
    marked_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
