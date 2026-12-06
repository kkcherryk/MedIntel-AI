"""
Razorpay payment flow.

How it works end to end:
  1. Frontend calls POST /create-order with the plan the user picked.
     We create a Razorpay "order" (a pending payment intent) and hand back
     its ID + the public Key ID + amount, and store a `Payment` row with
     status="created".
  2. Frontend opens Razorpay's Checkout popup using those values. The user
     pays (card/UPI/etc). Razorpay's JS returns a payment_id + signature.
  3. Frontend calls POST /verify with those values. We verify the signature
     server-side (never trust the client alone - anyone could fake a
     "success" callback in the browser). Only after verification do we
     activate the subscription and mark the Payment "paid".

This mirrors what Razorpay's own docs recommend: verification always happens
on the backend, using the Key Secret, which never touches the browser.
"""
from datetime import datetime

import razorpay
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.models.models import Payment, Plan, Subscription, User
from app.models.schemas import CreateOrderRequest, VerifyPaymentRequest
from app.services.permissions import require_admin

router = APIRouter(prefix="/api/payment", tags=["payments"])


def _client() -> razorpay.Client:
    if not settings.payments_live:
        raise HTTPException(500, "Payments are not configured on this server (missing RAZORPAY_KEY_ID/SECRET).")
    return razorpay.Client(auth=(settings.RAZORPAY_KEY_ID, settings.RAZORPAY_KEY_SECRET))


@router.get("/config")
def payment_config():
    """Frontend calls this to know whether to show the real checkout button
    or fall back to the Sprint-1 manual plan picker."""
    return {"payments_live": settings.payments_live, "key_id": settings.RAZORPAY_KEY_ID if settings.payments_live else None}


@router.post("/create-order")
def create_order(payload: CreateOrderRequest, db: Session = Depends(get_db), user: User = Depends(require_admin)):
    plan = db.query(Plan).filter(Plan.key == payload.plan_key).first()
    if not plan:
        raise HTTPException(404, f"Unknown plan '{payload.plan_key}'")
    if plan.price_inr_per_month <= 0:
        raise HTTPException(400, "This plan is free - no payment needed. Use /api/subscription/set-plan instead.")

    client = _client()
    amount_paise = plan.price_inr_per_month * 100  # Razorpay works in paise
    order = client.order.create({
        "amount": amount_paise,
        "currency": "INR",
        "receipt": f"hosp{user.hospital_id}_plan{plan.id}_{int(datetime.utcnow().timestamp())}",
        "notes": {"hospital_id": str(user.hospital_id), "plan_key": plan.key},
    })

    payment = Payment(
        hospital_id=user.hospital_id, plan_id=plan.id,
        razorpay_order_id=order["id"], amount_inr=plan.price_inr_per_month, status="created",
    )
    db.add(payment)
    db.commit()

    return {
        "order_id": order["id"],
        "amount_paise": amount_paise,
        "currency": "INR",
        "key_id": settings.RAZORPAY_KEY_ID,
        "plan_name": plan.name,
    }


@router.post("/verify")
def verify_payment(payload: VerifyPaymentRequest, db: Session = Depends(get_db), user: User = Depends(require_admin)):
    client = _client()

    payment_row = db.query(Payment).filter(Payment.razorpay_order_id == payload.razorpay_order_id).first()
    if not payment_row or payment_row.hospital_id != user.hospital_id:
        raise HTTPException(404, "No matching order for this hospital")
    if payment_row.status == "paid":
        raise HTTPException(400, "This order has already been paid and activated")

    try:
        client.utility.verify_payment_signature({
            "razorpay_order_id": payload.razorpay_order_id,
            "razorpay_payment_id": payload.razorpay_payment_id,
            "razorpay_signature": payload.razorpay_signature,
        })
    except razorpay.errors.SignatureVerificationError:
        payment_row.status = "failed"
        db.commit()
        raise HTTPException(400, "Payment signature verification failed")

    # Signature is valid -> this payment genuinely came from Razorpay, safe to activate
    payment_row.razorpay_payment_id = payload.razorpay_payment_id
    payment_row.status = "paid"

    sub = db.query(Subscription).filter(Subscription.hospital_id == user.hospital_id).first()
    if sub:
        sub.plan_id = payment_row.plan_id
        sub.status = "active"
        sub.start_date = datetime.utcnow()
    else:
        sub = Subscription(hospital_id=user.hospital_id, plan_id=payment_row.plan_id, status="active")
        db.add(sub)

    db.commit()
    return {"status": "activated", "plan_id": payment_row.plan_id}


@router.get("/billing/invoices")
def billing_invoices(db: Session = Depends(get_db), user: User = Depends(require_admin)):
    payments = (
        db.query(Payment)
        .filter(Payment.hospital_id == user.hospital_id)
        .order_by(Payment.created_at.desc())
        .all()
    )
    return [
        {
            "id": p.id,
            "plan_name": p.plan.name,
            "amount_inr": p.amount_inr,
            "status": p.status,
            "razorpay_payment_id": p.razorpay_payment_id,
            "created_at": p.created_at,
        }
        for p in payments
    ]
