"""
CSV import service, now hospital-scoped: every import only ever touches
rows belonging to the logged-in user's hospital_id, and every inserted
row is stamped with it automatically.
"""
import io

import pandas as pd
from sqlalchemy.orm import Session

from app.models.models import (Admission, BloodInventory, MedicineInventory,
                                Patient, RevenueTransaction)

SCHEMAS = {
    "patients": {
        "model": Patient,
        "required_columns": ["name", "age", "gender", "blood_group", "registration_date"],
        "optional_columns": ["contact", "address"],
        "date_columns": ["registration_date"],
    },
    "admissions": {
        "model": Admission,
        "required_columns": ["patient_id", "admission_date", "department", "total_cost"],
        "optional_columns": ["discharge_date", "bed_number", "insurance_claimed", "readmission"],
        "date_columns": ["admission_date", "discharge_date"],
    },
    "blood_inventory": {
        "model": BloodInventory,
        "required_columns": ["blood_group", "quantity_ml", "collection_date", "expiry_date"],
        "optional_columns": ["donor_id", "status"],
        "date_columns": ["collection_date", "expiry_date"],
    },
    "medicine_inventory": {
        "model": MedicineInventory,
        "required_columns": ["medicine_name", "batch_number", "quantity", "unit_price", "expiry_date"],
        "optional_columns": ["vendor_id", "reorder_level"],
        "date_columns": ["expiry_date"],
    },
    "revenue_transactions": {
        "model": RevenueTransaction,
        "required_columns": ["service_type", "department", "amount", "payment_mode", "transaction_date"],
        "optional_columns": ["admission_id"],
        "date_columns": ["transaction_date"],
    },
}


class CSVValidationError(Exception):
    pass


def preview_csv(dataset_type: str, file_bytes: bytes) -> dict:
    if dataset_type not in SCHEMAS:
        raise CSVValidationError(f"Unknown dataset type '{dataset_type}'")
    schema = SCHEMAS[dataset_type]
    try:
        df = pd.read_csv(io.BytesIO(file_bytes))
    except Exception as e:
        raise CSVValidationError(f"Could not parse CSV: {e}")

    missing = [c for c in schema["required_columns"] if c not in df.columns]
    if missing:
        raise CSVValidationError(
            f"Missing required column(s): {', '.join(missing)}. "
            f"Required columns are: {', '.join(schema['required_columns'])}"
        )

    return {
        "dataset_type": dataset_type,
        "row_count": len(df),
        "columns_found": list(df.columns),
        "sample_rows": df.head(5).fillna("").to_dict(orient="records"),
    }


def import_csv(db: Session, hospital_id: int, dataset_type: str, file_bytes: bytes, mode: str) -> dict:
    if dataset_type not in SCHEMAS:
        raise CSVValidationError(f"Unknown dataset type '{dataset_type}'")
    if mode not in ("replace", "append"):
        raise CSVValidationError("mode must be 'replace' or 'append'")

    schema = SCHEMAS[dataset_type]
    model = schema["model"]

    try:
        df = pd.read_csv(io.BytesIO(file_bytes))
    except Exception as e:
        raise CSVValidationError(f"Could not parse CSV: {e}")

    missing = [c for c in schema["required_columns"] if c not in df.columns]
    if missing:
        raise CSVValidationError(f"Missing required column(s): {', '.join(missing)}")

    for col in schema["date_columns"]:
        if col in df.columns:
            df[col] = pd.to_datetime(df[col], errors="coerce")
            if col in schema["required_columns"] and df[col].isna().any():
                bad_rows = df[df[col].isna()].index.tolist()[:5]
                raise CSVValidationError(
                    f"Column '{col}' has unparseable dates at row(s): {bad_rows}. "
                    f"Use format YYYY-MM-DD."
                )

    all_columns = schema["required_columns"] + schema["optional_columns"]
    df = df[[c for c in all_columns if c in df.columns]]

    # Replace only clears THIS table AND only THIS hospital's rows in it —
    # a second hospital's data on the same deployment is never touched.
    if mode == "replace":
        db.query(model).filter(model.hospital_id == hospital_id).delete()
        db.commit()

    records = df.where(pd.notnull(df), None).to_dict(orient="records")
    objects = [model(hospital_id=hospital_id, **{k: v for k, v in r.items() if v is not None}) for r in records]
    db.add_all(objects)
    db.commit()

    return {"dataset_type": dataset_type, "mode": mode, "rows_imported": len(objects)}


def get_csv_template(dataset_type: str) -> str:
    if dataset_type not in SCHEMAS:
        raise CSVValidationError(f"Unknown dataset type '{dataset_type}'")
    schema = SCHEMAS[dataset_type]
    header = ",".join(schema["required_columns"] + schema["optional_columns"])
    return header + "\n"