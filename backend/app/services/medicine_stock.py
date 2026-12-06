"""
Stock-in / stock-out logic for barcode-scanned medicine movements.
Every call here writes a MedicineTransaction row AND updates the cached
`quantity` on MedicineInventory atomically (same DB commit), so the two
numbers can never drift apart - "how much stock is there" always traces
back to a real, auditable movement history instead of a manually-typed
number.
"""
from datetime import date

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.models.models import MedicineInventory, MedicineTransaction


def stock_in(db: Session, hospital_id: int, user_id: int | None, barcode: str, quantity: int,
             medicine_name: str | None = None, batch_number: str | None = None,
             expiry_date: date | None = None, unit_price: float | None = None) -> MedicineInventory:
    if quantity <= 0:
        raise HTTPException(400, "Quantity must be positive")

    batch = db.query(MedicineInventory).filter(
        MedicineInventory.hospital_id == hospital_id, MedicineInventory.barcode == barcode
    ).first()

    if batch:
        # Known barcode - this is a restock of an existing batch, just add quantity
        batch.quantity = (batch.quantity or 0) + quantity
    else:
        # First time this barcode has been scanned - register a new batch.
        # Needs the extra fields since there's nothing to look up yet.
        if not (medicine_name and batch_number and expiry_date):
            raise HTTPException(
                400,
                "This barcode hasn't been seen before - provide medicine_name, batch_number, "
                "and expiry_date to register it as a new batch."
            )
        batch = MedicineInventory(
            hospital_id=hospital_id, barcode=barcode, medicine_name=medicine_name,
            batch_number=batch_number, quantity=quantity, expiry_date=expiry_date,
            unit_price=unit_price or 0, reorder_level=20,
        )
        db.add(batch)
        db.flush()  # assigns batch.medicine_id before we reference it below

    db.add(MedicineTransaction(
        hospital_id=hospital_id, medicine_id=batch.medicine_id, transaction_type="stock_in",
        quantity=quantity, barcode_scanned=barcode, created_by_user_id=user_id,
    ))
    db.commit()
    db.refresh(batch)
    return batch


def stock_out(db: Session, hospital_id: int, user_id: int | None, barcode: str, quantity: int) -> MedicineInventory:
    if quantity <= 0:
        raise HTTPException(400, "Quantity must be positive")

    batch = db.query(MedicineInventory).filter(
        MedicineInventory.hospital_id == hospital_id, MedicineInventory.barcode == barcode
    ).first()
    if not batch:
        raise HTTPException(404, "No medicine batch found for this barcode - scan a Stock In first if this is new stock.")
    if (batch.quantity or 0) < quantity:
        raise HTTPException(400, f"Only {batch.quantity} units left in this batch - can't dispense {quantity}.")

    batch.quantity -= quantity
    db.add(MedicineTransaction(
        hospital_id=hospital_id, medicine_id=batch.medicine_id, transaction_type="stock_out",
        quantity=quantity, barcode_scanned=barcode, created_by_user_id=user_id,
    ))
    db.commit()
    db.refresh(batch)
    return batch
