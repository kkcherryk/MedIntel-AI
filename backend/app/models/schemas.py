from datetime import date, datetime
from typing import Optional

from pydantic import BaseModel, EmailStr, Field

from app.models.models import UserRole


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: str
    name: str
    hospital_name: Optional[str] = None
    is_demo: bool = False


class UserCreate(BaseModel):
    """Public self-signup. Always creates a NEW hospital with the signer-up as
    its admin - the role is never taken from the request, and you can't join
    an existing hospital this way (admins add staff via /api/hospital/users)."""
    name: str = Field(min_length=1, max_length=100)
    email: EmailStr
    password: str = Field(min_length=6, max_length=128)
    hospital_name: str = Field(min_length=2, max_length=150)


class StaffCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    email: EmailStr
    password: str = Field(min_length=6, max_length=128)
    role: UserRole


class StaffUpdate(BaseModel):
    role: Optional[UserRole] = None
    is_active: Optional[bool] = None


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class GoogleAuthRequest(BaseModel):
    credential: str  # the ID token JWT returned by Google Identity Services
    hospital_name: Optional[str] = None  # used only if this is a brand-new user


class CreateOrderRequest(BaseModel):
    plan_key: str  # "starter" / "professional" / "enterprise"


class VerifyPaymentRequest(BaseModel):
    razorpay_order_id: str
    razorpay_payment_id: str
    razorpay_signature: str


class PatientOut(BaseModel):
    patient_id: int
    name: str
    age: int
    gender: str
    blood_group: str
    registration_date: date

    class Config:
        from_attributes = True


class KPICard(BaseModel):
    label: str
    value: float
    unit: str = ""
    trend_pct: Optional[float] = None


class BloodStockItem(BaseModel):
    blood_group: str
    available_ml: int
    expiring_within_7_days_ml: int
    status: str  # OK / LOW / CRITICAL


class BloodForecastPoint(BaseModel):
    date: date
    predicted_units: float
    lower_bound: float
    upper_bound: float


class MedicineStockItem(BaseModel):
    medicine_name: str
    quantity: int
    reorder_level: int
    days_to_expiry: int
    status: str


class MedicineForecastPoint(BaseModel):
    date: date
    predicted_quantity: float


class RevenueByDept(BaseModel):
    department: str
    revenue: float
    transaction_count: int


class BedStatus(BaseModel):
    department: str
    total_beds: int
    occupied: int
    available: int
    occupancy_pct: float


class CopilotQuery(BaseModel):
    question: str
    session_id: Optional[str] = None


class CopilotResponse(BaseModel):
    answer: str
    data: Optional[list] = None
    matched_intent: str
    source: str = "rule_based"


class AlertOut(BaseModel):
    id: int
    alert_type: str
    severity: str
    message: str
    channel: str
    sent_status: str
    created_at: datetime

    class Config:
        from_attributes = True
