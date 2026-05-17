"""Anomaly detection API router."""
import pandas as pd
from fastapi import APIRouter, HTTPException, Depends
from sqlalchemy.orm import Session

from app.database import get_db, EnergyReading
from app.schemas.schemas import AnomalyResponse, AnomalyPoint
from app.ml.anomaly.detector import detect_anomalies

router = APIRouter()


def _load_df(db: Session) -> pd.DataFrame:
    rows = db.query(EnergyReading).all()
    if not rows:
        raise HTTPException(404, "No dataset loaded")
    return pd.DataFrame([{
        "timestamp": r.timestamp, "device_id": r.device_id,
        "energy_kwh": r.energy_kwh,
    } for r in rows])


@router.get("/{device_id}", response_model=AnomalyResponse)
def get_anomalies(device_id: str, db: Session = Depends(get_db)):
    df = _load_df(db)
    if device_id not in df["device_id"].unique():
        raise HTTPException(404, f"Device '{device_id}' not found")
    try:
        result = detect_anomalies(df, device_id)
    except ValueError as e:
        raise HTTPException(422, str(e))

    points = [
        AnomalyPoint(
            timestamp=a["timestamp"], device_id=a["device_id"],
            energy_kwh=a["energy_kwh"], anomaly_score=a["anomaly_score"],
            is_anomaly=a["is_anomaly"], anomaly_type=a.get("anomaly_type"),
            description=a.get("description"),
        )
        for a in result["anomalies"]
    ]
    return AnomalyResponse(
        device_id=device_id,
        total_anomalies=result["total_anomalies"],
        anomaly_rate_pct=result["anomaly_rate_pct"],
        anomalies=points,
        alerts=result["alerts"],
    )
