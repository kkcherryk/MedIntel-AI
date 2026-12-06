"""Run once to (re)populate the database with 18 months of synthetic demo data.
    python seed.py
    python seed.py "My Real Hospital Name"   -> seeds a second, separate hospital
"""
import sys

from app.core.database import Base, SessionLocal, engine
from app.services.seed_data import seed

if __name__ == "__main__":
    hospital_name = sys.argv[1] if len(sys.argv) > 1 else "Demo Hospital"

    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        stats = seed(db, hospital_name=hospital_name)
        print("Seed complete:", stats)
        if hospital_name == "Demo Hospital":
            print("\nDemo logins:")
            print("  admin@medintel.ai       / admin123      (role: admin)")
            print("  pharmacy@medintel.ai    / pharmacy123    (role: pharmacy_manager)")
            print("  bloodbank@medintel.ai   / blood123       (role: blood_bank_manager)")
            print("  cfo@medintel.ai         / cfo123         (role: cfo)")
        else:
            print(f"\nSeeded '{hospital_name}' with demo data. Public sign-up can't join an existing "
                  f"hospital, so create its first admin directly, e.g. in a Python shell:\n"
                  f"  User(name=..., email=..., hashed_password=hash_password(...), role=UserRole.admin, "
                  f"hospital_id={stats['hospital_id']})\n"
                  f"That admin can then add the rest of the staff from the Team page.")
    finally:
        db.close()