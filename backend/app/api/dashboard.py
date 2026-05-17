"""Dashboard summary and historical data API router."""
import pandas as pd
from datetime import datetime, timedelta
from fastapi import APIRouter, HTTPException, Depends, Query
from typing import Optional
from sqlalchemy.orm import Session

from app.database import get_db, EnergyReading
from app.schemas.schemas import DashboardSummary

router = APIRouter()


def _load_df(db: Session) -> pd.DataFrame:
    rows = db.query(EnergyReading).all()
    return pd.DataFrame([{
        "timestamp": r.timestamp, "device_id": r.device_id,
        "building_id": r.building_id, "energy_kwh": r.energy_kwh,
        "temperature": r.temperature,
    } for r in rows])


@router.get("/summary", response_model=DashboardSummary)
def get_summary(db: Session = Depends(get_db)):
    df = _load_df(db)
    if df.empty:
        return DashboardSummary(
            total_devices=0, total_readings=0, total_kwh_today=0,
            total_kwh_week=0, active_anomalies=0, active_recommendations=0,
            peak_hour_today=None, avg_daily_kwh=0, devices=[],
        )

    df["timestamp"] = pd.to_datetime(df["timestamp"])
    now = df["timestamp"].max()
    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    week_start  = today_start - timedelta(days=7)

    today_df = df[df["timestamp"] >= today_start]
    week_df  = df[df["timestamp"] >= week_start]

    kwh_today = float(today_df["energy_kwh"].sum())
    kwh_week  = float(week_df["energy_kwh"].sum())

    # Peak hour
    if not today_df.empty:
        today_df = today_df.copy()
        today_df["hour"] = today_df["timestamp"].dt.hour
        peak_h = int(today_df.groupby("hour")["energy_kwh"].sum().idxmax())
        peak_str = f"{peak_h:02d}:00 – {peak_h+1:02d}:00"
    else:
        peak_str = None

    daily = df.copy()
    daily["date"] = df["timestamp"].dt.date
    avg_daily = float(daily.groupby("date")["energy_kwh"].sum().mean())

    return DashboardSummary(
        total_devices=int(df["device_id"].nunique()),
        total_readings=len(df),
        total_kwh_today=round(kwh_today, 2),
        total_kwh_week=round(kwh_week, 2),
        active_anomalies=0,          # filled by frontend after anomaly call
        active_recommendations=0,    # filled by frontend after opt call
        peak_hour_today=peak_str,
        avg_daily_kwh=round(avg_daily, 2),
        devices=sorted(df["device_id"].unique().tolist()),
    )


@router.get("/historical")
def get_historical(
    device_id: Optional[str] = Query(None),
    days: int = Query(30, ge=1, le=365),
    db: Session = Depends(get_db),
):
    df = _load_df(db)
    if df.empty:
        return {"data": []}

    df["timestamp"] = pd.to_datetime(df["timestamp"])
    cutoff = df["timestamp"].max() - timedelta(days=days)
    df = df[df["timestamp"] >= cutoff]
    if device_id:
        df = df[df["device_id"] == device_id]

    # Hourly aggregation
    df["ts"] = df["timestamp"].dt.floor("1h")
    agg = df.groupby(["ts", "device_id"])["energy_kwh"].sum().reset_index()
    agg["ts"] = agg["ts"].astype(str)
    return {"data": agg.to_dict(orient="records")}


@router.get("/devices")
def list_devices(db: Session = Depends(get_db)):
    df = _load_df(db)
    return {"devices": sorted(df["device_id"].unique().tolist()) if not df.empty else []}
