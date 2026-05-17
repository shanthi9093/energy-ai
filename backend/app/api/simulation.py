"""Scenario simulation API router."""
import pandas as pd
from fastapi import APIRouter, HTTPException, Depends
from sqlalchemy.orm import Session

from app.database import get_db, EnergyReading
from app.schemas.schemas import SimulationRequest, SimulationResponse
from app.ml.simulation.engine import simulate_scenario

router = APIRouter()


def _load_df(db: Session) -> pd.DataFrame:
    rows = db.query(EnergyReading).all()
    if not rows:
        raise HTTPException(404, "No dataset loaded")
    return pd.DataFrame([{
        "timestamp": r.timestamp, "device_id": r.device_id,
        "energy_kwh": r.energy_kwh,
    } for r in rows])


@router.post("", response_model=SimulationResponse)
def run_simulation(req: SimulationRequest, db: Session = Depends(get_db)):
    df = _load_df(db)
    if req.device_id not in df["device_id"].unique():
        raise HTTPException(404, f"Device '{req.device_id}' not found")
    try:
        result = simulate_scenario(
            df,
            device_id=req.device_id,
            horizon=req.horizon,
            occupancy_change_pct=req.occupancy_change_pct,
            temperature_delta=req.temperature_delta,
            devices_shutdown=req.devices_shutdown,
            peak_hour_reduction_pct=req.peak_hour_reduction_pct,
        )
    except ValueError as e:
        raise HTTPException(422, str(e))
    return SimulationResponse(**result)
