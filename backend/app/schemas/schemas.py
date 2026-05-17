"""Pydantic schemas for request/response validation."""
from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime


# ── Upload ────────────────────────────────────────────────────────────────────

class UploadResponse(BaseModel):
    message: str
    rows_inserted: int
    devices_found: List[str]
    date_range: dict


# ── Forecast ─────────────────────────────────────────────────────────────────

class ForecastRequest(BaseModel):
    device_id: str
    horizon: str = Field("24h", pattern="^(24h|7d|30d)$")
    model: str = Field("prophet", pattern="^(prophet|arima|regression)$")

class ForecastPoint(BaseModel):
    timestamp: datetime
    predicted: float
    lower_ci: Optional[float]
    upper_ci: Optional[float]

class ForecastResponse(BaseModel):
    device_id: str
    horizon: str
    model_used: str
    forecast: List[ForecastPoint]
    peak_hours: List[str]
    total_predicted_kwh: float
    mae: Optional[float]
    rmse: Optional[float]


# ── Anomaly ──────────────────────────────────────────────────────────────────

class AnomalyPoint(BaseModel):
    timestamp: datetime
    device_id: str
    energy_kwh: float
    anomaly_score: float
    is_anomaly: bool
    anomaly_type: Optional[str]
    description: Optional[str]

class AnomalyResponse(BaseModel):
    device_id: str
    total_anomalies: int
    anomaly_rate_pct: float
    anomalies: List[AnomalyPoint]
    alerts: List[str]


# ── Optimization ─────────────────────────────────────────────────────────────

class OptimizationRecommendation(BaseModel):
    id: int
    category: str
    priority: str
    title: str
    description: str
    savings_kwh: Optional[float]
    savings_pct: Optional[float]

class OptimizationResponse(BaseModel):
    device_id: Optional[str]
    total_recommendations: int
    potential_savings_kwh: float
    potential_savings_pct: float
    recommendations: List[OptimizationRecommendation]


# ── Simulation ────────────────────────────────────────────────────────────────

class SimulationRequest(BaseModel):
    device_id: str
    horizon: str = "7d"
    occupancy_change_pct: float = Field(0.0, ge=-100, le=300)
    temperature_delta: float = Field(0.0, ge=-20, le=20)
    devices_shutdown: List[str] = []
    peak_hour_reduction_pct: float = Field(0.0, ge=0, le=100)

class SimulationResponse(BaseModel):
    scenario: dict
    baseline_kwh: float
    simulated_kwh: float
    energy_savings_kwh: float
    energy_savings_pct: float
    cost_savings_usd: float
    co2_reduction_kg: float
    forecast_comparison: List[dict]


# ── Dashboard ─────────────────────────────────────────────────────────────────

class DashboardSummary(BaseModel):
    total_devices: int
    total_readings: int
    total_kwh_today: float
    total_kwh_week: float
    active_anomalies: int
    active_recommendations: int
    peak_hour_today: Optional[str]
    avg_daily_kwh: float
    devices: List[str]
