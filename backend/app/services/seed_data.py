"""
Generates 18 months of synthetic-but-realistic hospital data, scoped to a
single Hospital record (multi-tenant safe — running seed() again for a
different hospital_name creates a completely separate dataset).
"""
import random
from datetime import date, datetime, timedelta

from sqlalchemy.orm import Session

from app.models.models import (Admission, Alert, BloodInventory,
                                ComplianceChecklistItem, DailyConsumption,
                                Hospital, LicenseRecord, MedicineInventory,
                                Patient, RevenueTransaction, User, UserRole)
from app.services.demo import random_password_hash

random.seed(42)

BLOOD_GROUPS = ["O+", "O-", "A+", "A-", "B+", "B-", "AB+", "AB-"]
BLOOD_GROUP_WEIGHTS = [0.28, 0.07, 0.22, 0.06, 0.18, 0.05, 0.09, 0.05]

DEPARTMENTS = ["General Medicine", "Surgery", "ICU", "Orthopedics", "Pediatrics", "Cardiology", "Emergency"]
BED_CAPACITY = {"General Medicine": 20, "Surgery": 12, "ICU": 8, "Orthopedics": 10,
                "Pediatrics": 10, "Cardiology": 8, "Emergency": 12}

MEDICINES = [
    ("Paracetamol 500mg", 2.5), ("Amoxicillin 500mg", 6.0), ("Azithromycin 500mg", 12.0),
    ("Cetirizine 10mg", 1.8), ("Metformin 500mg", 3.2), ("Amlodipine 5mg", 4.0),
    ("Insulin Glargine", 320.0), ("ORS Sachet", 8.0), ("Ibuprofen 400mg", 2.2),
    ("Ceftriaxone Injection", 45.0), ("Salbutamol Inhaler", 150.0), ("Pantoprazole 40mg", 5.5),
]

FESTIVAL_WINDOWS_2025 = [
    (date(2024, 3, 20), date(2024, 3, 27)),
    (date(2024, 10, 28), date(2024, 11, 5)),
    (date(2025, 3, 10), date(2025, 3, 17)),
    (date(2025, 10, 17), date(2025, 10, 25)),
]

MONSOON_MONTHS = {6, 7, 8, 9}
WINTER_MONTHS = {12, 1, 2}

CHECKLIST_ITEMS = [
    ("NABH", "Patient Rights", "Written patient rights and responsibilities displayed in local language"),
    ("NABH", "Patient Rights", "Informed consent process documented for all invasive procedures"),
    ("NABH", "Infection Control", "Hand hygiene compliance monitoring in place"),
    ("NABH", "Infection Control", "Biomedical waste segregation as per color-coding norms"),
    ("NABH", "Facility Management", "Fire safety drills conducted at least twice a year"),
    ("NABH", "Facility Management", "Medical equipment calibration records up to date"),
    ("NABH", "Human Resources", "Staff credentialing and privileging process documented"),
    ("NABH", "Human Resources", "Mandatory CPR/BLS training completion for clinical staff"),
    ("NABL", "Quality Management", "Internal quality control for lab tests documented daily"),
    ("NABL", "Quality Management", "External quality assessment scheme (EQAS) participation current"),
    ("NABL", "Sample Management", "Sample collection, labeling, and chain-of-custody SOP followed"),
    ("Fire Safety", "Fire NOC", "Valid Fire No-Objection Certificate from local authority"),
    ("Fire Safety", "Equipment", "Fire extinguishers inspected and tagged within last 12 months"),
    ("Biomedical Waste", "Segregation", "Color-coded bins available at all waste generation points"),
    ("Biomedical Waste", "Disposal", "Authorized biomedical waste vendor contract active"),
    ("PCPNDT", "Registration", "PCPNDT Act registration valid (if ultrasound services offered)"),
    ("ABDM", "Digital Health", "Health Facility Registry (HFR) registration completed"),
    ("ABDM", "Digital Health", "ABHA-linked patient ID capture enabled at registration"),
]

LICENSES = [
    ("Drug License (Retail)", "State Drug Control Dept.", 400, 1200),
    ("Clinical Establishment Act Registration", "State Health Dept.", 200, 900),
    ("Fire NOC", "State Fire Dept.", 20, 365),
    ("Biomedical Waste Authorization", "State Pollution Control Board", 60, 730),
    ("PCPNDT Registration", "District Appropriate Authority", 500, 1095),
    ("Radiation Safety License (AERB)", "AERB", 15, 1825),
]


def _is_in_festival_window(d: date) -> bool:
    return any(start <= d <= end for start, end in FESTIVAL_WINDOWS_2025)


def _random_name(i: int) -> str:
    first = ["Aarav", "Vivaan", "Aditya", "Ananya", "Diya", "Ishaan", "Kavya", "Meera",
             "Rohan", "Sanya", "Vihaan", "Zara", "Kabir", "Priya", "Arjun", "Neha"]
    last = ["Sharma", "Verma", "Iyer", "Patel", "Reddy", "Nair", "Gupta", "Khan", "Singh", "Das"]
    return f"{random.choice(first)} {random.choice(last)} #{i}"


def _get_or_create_hospital(db: Session, hospital_name: str) -> Hospital:
    hospital = db.query(Hospital).filter(Hospital.name == hospital_name).first()
    if not hospital:
        hospital = Hospital(name=hospital_name)
        db.add(hospital)
        db.commit()
        db.refresh(hospital)
    return hospital


def seed(db: Session, days: int = 545, hospital_name: str = "Demo Hospital"):
    """Seeds (or re-seeds) one hospital's worth of data. Safe to call multiple
    times with different hospital_name values — each call only ever touches
    that hospital's own rows."""
    hospital = _get_or_create_hospital(db, hospital_name)
    hid = hospital.id

    for model in [DailyConsumption, RevenueTransaction, Admission, BloodInventory,
                  MedicineInventory, Patient, Alert, ComplianceChecklistItem, LicenseRecord]:
        db.query(model).filter(model.hospital_id == hid).delete()
    db.commit()

    # --- demo users (one per role, only created once for the demo hospital) ---
    if hospital_name == "Demo Hospital" and not db.query(User).filter(User.email == "admin@medintel.ai").first():
        demo_users = [
            # Random passwords: demo users are reached via the one-click demo sign-in only.
            User(name="Hospital Admin", email="admin@medintel.ai",
                 hashed_password=random_password_hash(), role=UserRole.admin, hospital_id=hid),
            User(name="Priya Pharmacy", email="pharmacy@medintel.ai",
                 hashed_password=random_password_hash(), role=UserRole.pharmacy_manager, hospital_id=hid),
            User(name="Rahul Blood Bank", email="bloodbank@medintel.ai",
                 hashed_password=random_password_hash(), role=UserRole.blood_bank_manager, hospital_id=hid),
            User(name="Anita CFO", email="cfo@medintel.ai",
                 hashed_password=random_password_hash(), role=UserRole.cfo, hospital_id=hid),
        ]
        db.add_all(demo_users)
        db.commit()

    start_date = date.today() - timedelta(days=days)

    patients = []
    for i in range(1, 1201):
        bg = random.choices(BLOOD_GROUPS, weights=BLOOD_GROUP_WEIGHTS)[0]
        p = Patient(
            hospital_id=hid, name=_random_name(i), age=random.randint(1, 90),
            gender=random.choice(["Male", "Female"]),
            contact=f"9{random.randint(100000000, 999999999)}",
            address="Bengaluru, KA", blood_group=bg,
            registration_date=start_date + timedelta(days=random.randint(0, days)),
        )
        patients.append(p)
    db.add_all(patients)
    db.commit()
    for p in patients:
        db.refresh(p)

    admissions_batch, revenue_batch, consumption_batch = [], [], []

    for day_offset in range(days):
        d = start_date + timedelta(days=day_offset)
        is_weekend = d.weekday() >= 5
        festival = _is_in_festival_window(d)
        monsoon = d.month in MONSOON_MONTHS
        winter = d.month in WINTER_MONTHS

        base_admissions = 6 if is_weekend else 9
        if festival:
            base_admissions += 4
        n_admissions = max(0, int(random.gauss(base_admissions, 2)))

        for _ in range(n_admissions):
            patient = random.choice(patients)
            dept = random.choices(DEPARTMENTS, weights=[20, 15, 8, 12, 15, 10, 20])[0]
            los_days = min(10, max(0, int(random.gauss(3.5, 2))))
            admit_dt = datetime.combine(d, datetime.min.time()) + timedelta(hours=random.randint(0, 23))
            discharge_dt = admit_dt + timedelta(days=los_days)
            if discharge_dt > datetime.combine(date.today(), datetime.min.time()):
                discharge_dt = None
            cost = round(random.gauss(18000, 9000), 2)
            cost = max(1500, cost)
            adm = Admission(
                hospital_id=hid, patient_id=patient.patient_id, admission_date=admit_dt,
                discharge_date=discharge_dt, department=dept,
                bed_number=f"{dept[:3].upper()}-{random.randint(1, BED_CAPACITY[dept])}",
                total_cost=cost, insurance_claimed=random.random() > 0.55,
                readmission=random.random() < 0.08,
            )
            admissions_batch.append(adm)

        n_opd = max(0, int(random.gauss(25 if not is_weekend else 12, 5)))
        for _ in range(n_opd):
            svc = random.choices(["OPD", "Diagnostics", "Pharmacy", "Surgery", "IPD"],
                                  weights=[40, 25, 20, 8, 7])[0]
            amt = {"OPD": (300, 1200), "Diagnostics": (500, 4000), "Pharmacy": (100, 1500),
                   "Surgery": (15000, 80000), "IPD": (5000, 40000)}[svc]
            revenue_batch.append(RevenueTransaction(
                hospital_id=hid, admission_id=None, service_type=svc,
                department=random.choice(DEPARTMENTS),
                amount=round(random.uniform(*amt), 2),
                payment_mode=random.choice(["Cash", "Card", "Insurance", "UPI"]),
                transaction_date=datetime.combine(d, datetime.min.time()) + timedelta(hours=random.randint(8, 20)),
            ))

        for bg, w in zip(BLOOD_GROUPS, BLOOD_GROUP_WEIGHTS):
            base = 3.0 * w * 8
            mult = 1.0
            if festival:
                mult *= 2.2
            if monsoon:
                mult *= 1.15
            usage = max(0, random.gauss(base * mult, base * 0.3))
            if random.random() < 0.01:
                usage *= 3
            consumption_batch.append(DailyConsumption(hospital_id=hid, date=d, metric_type="blood",
                                                        item_key=bg, quantity_used=round(usage, 1)))

        for name, price in MEDICINES:
            base = 25
            mult = 1.0
            if winter and name in ("Azithromycin 500mg", "Salbutamol Inhaler", "Paracetamol 500mg"):
                mult *= 1.8
            if monsoon and name in ("ORS Sachet", "Amoxicillin 500mg", "Paracetamol 500mg"):
                mult *= 1.7
            usage = max(0, random.gauss(base * mult, base * 0.25))
            consumption_batch.append(DailyConsumption(hospital_id=hid, date=d, metric_type="medicine",
                                                        item_key=name, quantity_used=round(usage, 1)))

        if len(admissions_batch) > 500:
            db.add_all(admissions_batch); db.add_all(revenue_batch); db.add_all(consumption_batch)
            db.commit()
            admissions_batch, revenue_batch, consumption_batch = [], [], []

    db.add_all(admissions_batch); db.add_all(revenue_batch); db.add_all(consumption_batch)
    db.commit()

    blood_lots = []
    for bg, w in zip(BLOOD_GROUPS, BLOOD_GROUP_WEIGHTS):
        n_lots = max(2, int(w * 40))
        for _ in range(n_lots):
            collected = date.today() - timedelta(days=random.randint(0, 38))
            expiry = collected + timedelta(days=42)
            blood_lots.append(BloodInventory(
                hospital_id=hid, blood_group=bg, quantity_ml=random.choice([350, 450]),
                collection_date=collected, expiry_date=expiry,
                donor_id=random.randint(1000, 9999), status="Available",
            ))
    db.add_all(blood_lots)

    med_batches = []
    for name, price in MEDICINES:
        for b in range(random.randint(2, 4)):
            qty = random.randint(15, 400)
            expiry = date.today() + timedelta(days=random.randint(10, 400))
            med_batches.append(MedicineInventory(
                hospital_id=hid, medicine_name=name, batch_number=f"B{random.randint(10000,99999)}",
                quantity=qty, unit_price=price, expiry_date=expiry,
                vendor_id=random.randint(1, 15), reorder_level=40,
            ))
    db.add_all(med_batches)
    db.commit()

    compliance_rows = []
    for i, (standard, category, item_text) in enumerate(CHECKLIST_ITEMS):
        is_done = i % 3 != 0
        compliance_rows.append(ComplianceChecklistItem(
            hospital_id=hid, standard=standard, category=category, item=item_text,
            status="compliant" if is_done else "pending",
            last_reviewed=date.today() - timedelta(days=random.randint(5, 120)) if is_done else None,
        ))
    db.add_all(compliance_rows)

    license_rows = []
    for name, authority, days_left, validity_days in LICENSES:
        expiry = date.today() + timedelta(days=days_left)
        issue = expiry - timedelta(days=validity_days)
        license_rows.append(LicenseRecord(
            hospital_id=hid, license_type=name, license_number=f"LIC-{random.randint(10000,99999)}",
            issuing_authority=authority, issue_date=issue, expiry_date=expiry, status="active",
        ))
    db.add_all(license_rows)
    db.commit()

    return {
        "hospital": hospital_name,
        "hospital_id": hid,
        "patients": len(patients),
        "days_of_history": days,
        "blood_lots": len(blood_lots),
        "medicine_batches": len(med_batches),
    }