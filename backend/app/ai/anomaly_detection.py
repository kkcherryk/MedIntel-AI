"""Anomaly detection for unusual consumption spikes (blood or medicine)."""
import pandas as pd
from sklearn.ensemble import IsolationForest
from sqlalchemy.orm import Session

from app.models.models import DailyConsumption


def detect_anomalies(db: Session, hospital_id: int, metric_type: str, item_key: str, lookback_days: int = 90) -> list[dict]:
    rows = (
        db.query(DailyConsumption)
        .filter(DailyConsumption.hospital_id == hospital_id,
                DailyConsumption.metric_type == metric_type, DailyConsumption.item_key == item_key)
        .order_by(DailyConsumption.date.desc())
        .limit(lookback_days)
        .all()
    )
    if len(rows) < 20:
        return []
    df = pd.DataFrame([{"date": r.date, "y": r.quantity_used} for r in rows]).sort_values("date")

    clf = IsolationForest(contamination=0.05, random_state=42)
    df["anomaly"] = clf.fit_predict(df[["y"]])
    flagged = df[df["anomaly"] == -1].tail(5)

    return [
        {"date": row.date.isoformat(), "item": item_key, "quantity_used": row.y,
         "note": "Unusual consumption spike vs. recent pattern"}
        for row in flagged.itertuples()
    ]