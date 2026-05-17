"""
/api/forecast – Forecast generation endpoints.
"""
import pandas as pd
from fastapi import APIRouter, HTTPException, Depends, BackgroundTasks
from sqlalchemy.orm import Session

from app.database import get_db, EnergyReading
from app.schemas.schemas import ForecastRequest, ForecastResponse, ForecastPoint
from app.ml.forecasting.engine import run_forecast

router = APIRouter()


def _load_df(db: Session) -> pd.DataFrame:
    rows = db.query(EnergyReading).all()
    if not rows:
        raise HTTPException(404, "No dataset loaded – upload a CSV first")
    return pd.DataFrame([{
        "timestamp":   r.timestamp,
        "device_id":   r.device_id,
        "building_id": r.building_id,
        "energy_kwh":  r.energy_kwh,
        "temperature": r.temperature,
    } for r in rows])


@router.post("", response_model=ForecastResponse)
def generate_forecast(req: ForecastRequest, db: Session = Depends(get_db)):
    df = _load_df(db)
    if req.device_id not in df["device_id"].unique():
        raise HTTPException(404, f"Device '{req.device_id}' not found in dataset")

    try:
        result = run_forecast(df, req.device_id, req.horizon, req.model)
    except ValueError as e:
        raise HTTPException(422, str(e))
    except ImportError as e:
        raise HTTPException(503, str(e))

    points = [
        ForecastPoint(
            timestamp=ts,
            predicted=round(p, 4),
            lower_ci=round(l, 4) if l is not None else None,
            upper_ci=round(u, 4) if u is not None else None,
        )
        for ts, p, l, u in zip(
            result["timestamps"],
            result["predicted"],
            result.get("lower_ci", [None] * len(result["predicted"])),
            result.get("upper_ci", [None] * len(result["predicted"])),
        )
    ]

    metrics = result.get("metrics", {})
    return ForecastResponse(
        device_id=req.device_id,
        horizon=req.horizon,
        model_used=req.model,
        forecast=points,
        peak_hours=result["peak_hours"],
        total_predicted_kwh=result["total_kwh"],
        mae=metrics.get("mae"),
        rmse=metrics.get("rmse"),
    )


@router.get("/devices")
def list_devices(db: Session = Depends(get_db)):
    rows = db.query(EnergyReading.device_id).distinct().all()
    return {"devices": [r[0] for r in rows]}
