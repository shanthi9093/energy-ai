"""Optimization recommendations API router."""
import pandas as pd
from fastapi import APIRouter, HTTPException, Depends, Query
from typing import Optional
from sqlalchemy.orm import Session

from app.database import get_db, EnergyReading
from app.schemas.schemas import OptimizationResponse, OptimizationRecommendation
from app.ml.optimization.engine import generate_recommendations

router = APIRouter()


def _load_df(db: Session) -> pd.DataFrame:
    rows = db.query(EnergyReading).all()
    if not rows:
        raise HTTPException(404, "No dataset loaded")
    return pd.DataFrame([{
        "timestamp": r.timestamp, "device_id": r.device_id,
        "energy_kwh": r.energy_kwh,
    } for r in rows])


@router.get("", response_model=OptimizationResponse)
def get_recommendations(
    device_id: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    df = _load_df(db)
    result = generate_recommendations(df, device_id)
    recs = [OptimizationRecommendation(**r) for r in result["recommendations"]]
    return OptimizationResponse(
        device_id=result["device_id"],
        total_recommendations=result["total_recommendations"],
        potential_savings_kwh=result["potential_savings_kwh"],
        potential_savings_pct=result["potential_savings_pct"],
        recommendations=recs,
    )
