"""
Scenario Simulation Engine.
All business constants loaded from app.config (which reads .env).
"""
import numpy as np
import pandas as pd
from typing import Dict, Any, List

from app.utils.preprocessing import resample_hourly
from app.config import ELECTRICITY_COST_PER_KWH, CO2_KG_PER_KWH

PEAK_HOURS = list(range(6, 10)) + list(range(17, 22))


def _apply_scenario(
    series: pd.DataFrame,
    occupancy_change_pct: float,
    temperature_delta: float,
    devices_shutdown: List[str],
    peak_hour_reduction_pct: float,
    device_id: str,
) -> np.ndarray:
    values = series["y"].values.copy().astype(float)
    values *= 1.0 + (occupancy_change_pct / 100) * 0.6   # 60% occupancy-driven
    values *= 1.0 + (temperature_delta * 0.03)             # 3%/°C HVAC proxy
    if device_id in devices_shutdown:
        values *= 0.10
    if peak_hour_reduction_pct > 0:
        hours = pd.to_datetime(series["ds"]).dt.hour.values
        values[np.isin(hours, PEAK_HOURS)] *= (1 - peak_hour_reduction_pct / 100)
    return np.clip(values, 0, None)


def simulate_scenario(
    df: pd.DataFrame,
    device_id: str,
    horizon: str = "7d",
    occupancy_change_pct: float = 0.0,
    temperature_delta: float = 0.0,
    devices_shutdown: List[str] = [],
    peak_hour_reduction_pct: float = 0.0,
) -> Dict[str, Any]:
    hours_map = {"24h": 24, "7d": 168, "30d": 720}
    hours = hours_map.get(horizon, 168)

    series = resample_hourly(df, device_id).tail(hours).reset_index(drop=True)
    if len(series) == 0:
        raise ValueError("No data available for simulation")

    baseline  = series["y"].values.copy().astype(float)
    simulated = _apply_scenario(
        series, occupancy_change_pct, temperature_delta,
        devices_shutdown, peak_hour_reduction_pct, device_id
    )

    baseline_kwh  = float(baseline.sum())
    simulated_kwh = float(simulated.sum())
    savings_kwh   = baseline_kwh - simulated_kwh
    savings_pct   = savings_kwh / (baseline_kwh + 1e-6) * 100

    comparison = [
        {
            "timestamp": row["ds"].isoformat(),
            "baseline":  round(float(baseline[idx]), 3),
            "simulated": round(float(simulated[idx]), 3),
        }
        for idx, (_, row) in enumerate(series.iterrows())
    ]

    return {
        "scenario": {
            "device_id": device_id, "horizon": horizon,
            "occupancy_change_pct": occupancy_change_pct,
            "temperature_delta": temperature_delta,
            "devices_shutdown": devices_shutdown,
            "peak_hour_reduction": peak_hour_reduction_pct,
        },
        "baseline_kwh":        round(baseline_kwh, 2),
        "simulated_kwh":       round(simulated_kwh, 2),
        "energy_savings_kwh":  round(savings_kwh, 2),
        "energy_savings_pct":  round(savings_pct, 2),
        "cost_savings_usd":    round(savings_kwh * ELECTRICITY_COST_PER_KWH, 2),
        "co2_reduction_kg":    round(savings_kwh * CO2_KG_PER_KWH, 2),
        "forecast_comparison": comparison,
    }
