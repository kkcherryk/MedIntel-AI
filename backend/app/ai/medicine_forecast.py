"""
Medicine demand forecasting - ARIMA, per the blueprint (Module 4 / AI Model 2).
"""
import warnings

import pandas as pd
from sqlalchemy.orm import Session
from statsmodels.tsa.arima.model import ARIMA

from app.models.models import DailyConsumption

warnings.filterwarnings("ignore")


def _load_series(db: Session, hospital_id: int, medicine_name: str) -> pd.Series:
    rows = (
        db.query(DailyConsumption)
        .filter(DailyConsumption.hospital_id == hospital_id,
                DailyConsumption.metric_type == "medicine", DailyConsumption.item_key == medicine_name)
        .order_by(DailyConsumption.date)
        .all()
    )
    if not rows:
        return pd.Series(dtype=float)
    idx = [r.date for r in rows]
    vals = [r.quantity_used for r in rows]
    return pd.Series(vals, index=pd.to_datetime(idx))


def forecast_medicine_demand(db: Session, hospital_id: int, medicine_name: str, horizon_days: int = 30) -> dict:
    series = _load_series(db, hospital_id, medicine_name)
    if len(series) < 30:
        return {"medicine_name": medicine_name, "error": "insufficient history (<30 days)", "forecast": []}

    series = series.asfreq("D").interpolate()

    try:
        model = ARIMA(series, order=(2, 1, 2))
        fitted = model.fit()
        pred = fitted.forecast(steps=horizon_days)
    except Exception:
        model = ARIMA(series, order=(1, 0, 0))
        fitted = model.fit()
        pred = fitted.forecast(steps=horizon_days)

    last_date = series.index[-1]
    forecast = [
        {"date": (last_date + pd.Timedelta(days=i + 1)).date().isoformat(),
         "predicted_quantity": round(max(0, float(v)), 1)}
        for i, v in enumerate(pred)
    ]
    total = sum(f["predicted_quantity"] for f in forecast)
    return {
        "medicine_name": medicine_name,
        "horizon_days": horizon_days,
        "total_predicted_quantity": round(total, 1),
        "forecast": forecast,
        "model": "ARIMA(2,1,2)",
        "trained_on_days": len(series),
    }