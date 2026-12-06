from datetime import date, timedelta

from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user
from app.services.permissions import require_feature
from app.models.models import Admission, Patient

router = APIRouter(prefix="/api/patients", tags=["patient-analytics"],
                    dependencies=[Depends(require_feature("patients"))])


@router.get("/kpis")
def patient_kpis(db: Session = Depends(get_db), user=Depends(get_current_user)):
    hid = user.hospital_id
    total_patients = db.query(func.count(Patient.patient_id)).filter(Patient.hospital_id == hid).scalar()
    since_30 = date.today() - timedelta(days=30)
    since_60 = date.today() - timedelta(days=60)
    footfall_30 = db.query(func.count(Admission.admission_id)).filter(
        Admission.hospital_id == hid, Admission.admission_date >= since_30).scalar()
    footfall_prev_30 = db.query(func.count(Admission.admission_id)).filter(
        Admission.hospital_id == hid, Admission.admission_date >= since_60, Admission.admission_date < since_30).scalar()
    trend = ((footfall_30 - footfall_prev_30) / footfall_prev_30 * 100) if footfall_prev_30 else 0

    readmit_total = db.query(func.count(Admission.admission_id)).filter(
        Admission.hospital_id == hid, Admission.admission_date >= since_30).scalar()
    readmit_yes = db.query(func.count(Admission.admission_id)).filter(
        Admission.hospital_id == hid, Admission.admission_date >= since_30, Admission.readmission == True).scalar()  # noqa: E712
    readmission_rate = round((readmit_yes / readmit_total * 100), 1) if readmit_total else 0

    avg_cost = db.query(func.avg(Admission.total_cost)).filter(
        Admission.hospital_id == hid, Admission.admission_date >= since_30).scalar() or 0

    return {
        "total_patients": total_patients,
        "footfall_last_30_days": footfall_30,
        "footfall_trend_pct": round(trend, 1),
        "readmission_rate_pct": readmission_rate,
        "avg_cost_per_admission": round(avg_cost, 0),
    }


@router.get("/demographics")
def demographics(db: Session = Depends(get_db), user=Depends(get_current_user)):
    hid = user.hospital_id
    gender = db.query(Patient.gender, func.count(Patient.patient_id)).filter(
        Patient.hospital_id == hid).group_by(Patient.gender).all()
    age_buckets = {"0-18": 0, "19-35": 0, "36-55": 0, "56-75": 0, "76+": 0}
    for (age,) in db.query(Patient.age).filter(Patient.hospital_id == hid).all():
        if age <= 18: age_buckets["0-18"] += 1
        elif age <= 35: age_buckets["19-35"] += 1
        elif age <= 55: age_buckets["36-55"] += 1
        elif age <= 75: age_buckets["56-75"] += 1
        else: age_buckets["76+"] += 1
    blood_group = db.query(Patient.blood_group, func.count(Patient.patient_id)).filter(
        Patient.hospital_id == hid).group_by(Patient.blood_group).all()

    return {
        "by_gender": [{"gender": g, "count": c} for g, c in gender],
        "by_age_group": [{"age_group": k, "count": v} for k, v in age_buckets.items()],
        "by_blood_group": [{"blood_group": bg, "count": c} for bg, c in blood_group],
    }


@router.get("/disease-trends")
def disease_trends(db: Session = Depends(get_db), user=Depends(get_current_user)):
    hid = user.hospital_id
    since = date.today() - timedelta(days=90)
    rows = (
        db.query(Admission.department, func.count(Admission.admission_id).label("cnt"),
                  func.avg(Admission.total_cost).label("avg_cost"))
        .filter(Admission.hospital_id == hid, Admission.admission_date >= since)
        .group_by(Admission.department)
        .order_by(func.count(Admission.admission_id).desc())
        .all()
    )
    return [{"department": r.department, "admissions_90d": r.cnt, "avg_cost": round(r.avg_cost, 0)} for r in rows]