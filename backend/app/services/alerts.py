"""
Alert service (blueprint: 'WhatsApp/Email/SMS alerts for critical events').

Runs in one of two modes automatically, based on config:
  - LOG MODE (default): alert is generated, stored in the DB, and printed to
    the server log. Nothing external is called. This is what runs out of the
    box with zero credentials.
  - LIVE MODE: once TWILIO_* / SMTP_* env vars are set, the same call sends
    a real WhatsApp message (via Twilio) or email (via SMTP).

This means the alert-generation logic (what counts as low stock, what
counts as expiring soon) is fully testable today, and going live later is
purely a matter of adding credentials to .env - no code changes.
"""
import logging
import smtplib
from email.mime.text import MIMEText

import requests
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.models import Alert

logger = logging.getLogger("medintel.alerts")
logging.basicConfig(level=logging.INFO)


def _send_whatsapp(to_number: str, message: str) -> str:
    if not settings.alerts_live:
        logger.info(f"[LOG-MODE WhatsApp] to={to_number}: {message}")
        return "logged"
    try:
        from twilio.rest import Client
        client = Client(settings.TWILIO_ACCOUNT_SID, settings.TWILIO_AUTH_TOKEN)
        client.messages.create(
            from_=settings.TWILIO_WHATSAPP_FROM,
            to=f"whatsapp:{to_number}",
            body=message,
        )
        return "sent"
    except Exception as e:
        logger.error(f"WhatsApp send failed: {e}")
        return "failed"


def _send_email_via_resend(to_email: str, subject: str, message: str) -> str:
    """Resend's API is plain HTTPS (port 443) - the same kind of call Twilio
    already uses successfully. This is what actually works on Render's free
    tier, since SMTP port 587 is network-blocked there."""
    try:
        resp = requests.post(
            "https://api.resend.com/emails",
            headers={
                "Authorization": f"Bearer {settings.RESEND_API_KEY}",
                "Content-Type": "application/json",
            },
            json={
                "from": settings.RESEND_FROM_EMAIL,
                "to": [to_email],
                "subject": subject,
                "text": message,
            },
            timeout=10,
        )
        if resp.status_code in (200, 201):
            return "sent"
        logger.error(f"Resend send failed: {resp.status_code} {resp.text}")
        return "failed"
    except Exception as e:
        logger.error(f"Resend send failed: {e}")
        return "failed"


def _send_email_via_smtp(to_email: str, subject: str, message: str) -> str:
    """Fallback for self-hosted/paid environments where outbound SMTP isn't
    blocked. Not usable on Render's free tier - see settings.email_provider."""
    try:
        msg = MIMEText(message)
        msg["Subject"] = subject
        msg["From"] = settings.SMTP_FROM_EMAIL
        msg["To"] = to_email
        with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT) as server:
            server.starttls()
            server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
            server.send_message(msg)
        return "sent"
    except Exception as e:
        logger.error(f"SMTP send failed: {e}")
        return "failed"


def _send_email(to_email: str, subject: str, message: str) -> str:
    provider = settings.email_provider
    if provider == "resend":
        return _send_email_via_resend(to_email, subject, message)
    if provider == "smtp":
        return _send_email_via_smtp(to_email, subject, message)
    logger.info(f"[LOG-MODE Email] to={to_email} subject={subject}: {message}")
    return "logged"


def raise_alert(db: Session, hospital_id: int, alert_type: str, severity: str, message: str,
                 channel: str = "log", to: str | None = None) -> Alert:
    status = "logged"
    if channel == "whatsapp" and to:
        status = _send_whatsapp(to, message)
    elif channel == "email" and to:
        status = _send_email(to, f"MedIntel AI Alert: {alert_type}", message)
    else:
        logger.info(f"[{severity.upper()}] {alert_type}: {message}")

    alert = Alert(hospital_id=hospital_id, alert_type=alert_type, severity=severity, message=message,
                   channel=channel, sent_status=status)
    db.add(alert)
    db.commit()
    db.refresh(alert)
    return alert
