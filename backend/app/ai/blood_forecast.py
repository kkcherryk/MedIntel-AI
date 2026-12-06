"""
Blood demand forecasting - Facebook Prophet, per the blueprint (Module 3 / AI Model 1).
"""
from datetime import date, timedelta

import pandas as pd
from prophet import Prophet
from sqlalchemy.orm import Session

from app.models.models import DailyConsumption


def _load_series(db: Session, hospital_id: int, blood_group: str) -> pd.DataFrame:
    rows = (
        db.query(DailyConsumption)
        .filter(DailyConsumption.hospital_id == hospital_id,
                DailyConsumption.metric_type == "blood", DailyConsumption.item_key == blood_group)
        .order_by(DailyConsumption.date)
        .all()
    )
    df = pd.DataFrame([{"ds": r.date, "y": r.quantity_used} for r in rows])
    return df


def forecast_blood_demand(db: Session, hospital_id: int, blood_group: str, horizon_days: int = 7) -> dict:
    df = _load_series(db, hospital_id, blood_group)
    if len(df) < 30:
        return {"blood_group": blood_group, "error": "insufficient history (<30 days)", "forecast": []}

    model = Prophet(
        interval_width=0.80,
        weekly_seasonality=True,
        yearly_seasonality=len(df) > 300,
        daily_seasonality=False,
        changepoint_prior_scale=0.2,
    )
    model.fit(df)

    future = model.make_future_dataframe(periods=horizon_days)
    fc = model.predict(future)
    tail = fc.tail(horizon_days)[["ds", "yhat", "yhat_lower", "yhat_upper"]]

    forecast = [
        {
            "date": row.ds.date().isoformat(),
            "predicted_units": round(max(0, row.yhat), 1),
            "lower_bound": round(max(0, row.yhat_lower), 1),
            "upper_bound": round(max(0, row.yhat_upper), 1),
        }
        for row in tail.itertuples()
    ]
    total_predicted = sum(f["predicted_units"] for f in forecast)
    return {
        "blood_group": blood_group,
        "horizon_days": horizon_days,
        "total_predicted_units": round(total_predicted, 1),
        "forecast": forecast,
        "model": "Prophet (weekly seasonality, 80% CI)",
        "trained_on_days": len(df),
    }


def backtest_mape(db: Session, hospital_id: int, blood_group: str, test_days: int = 14) -> float | None:
    df = _load_series(db, hospital_id, blood_group)
    if len(df) < test_days + 60:
        return None
    train, test = df.iloc[:-test_days], df.iloc[-test_days:]
    model = Prophet(weekly_seasonality=True, daily_seasonality=False)
    model.fit(train)
    future = model.make_future_dataframe(periods=test_days)
    fc = model.predict(future).tail(test_days)
    actual = test["y"].values
    pred = fc["yhat"].values
    mask = actual > 0
    if mask.sum() == 0:
        return None
    mape = (abs((actual[mask] - pred[mask]) / actual[mask])).mean() * 100
    return round(float(mape), 1)