"""
Shared preprocessing helpers used by all ML modules.
"""
import pandas as pd
import numpy as np
from typing import Tuple


def load_and_clean(df: pd.DataFrame) -> pd.DataFrame:
    """Clean raw readings: parse timestamps, drop dupes, fill gaps."""
    df = df.copy()
    df["timestamp"] = pd.to_datetime(df["timestamp"], errors="coerce")
    df = df.dropna(subset=["timestamp", "energy_kwh"])
    df = df[df["energy_kwh"] >= 0]
    df = df.drop_duplicates(subset=["timestamp", "device_id"])
    df = df.sort_values("timestamp").reset_index(drop=True)
    return df


def add_time_features(df: pd.DataFrame) -> pd.DataFrame:
    """Add cyclical and categorical time features for ML models."""
    df = df.copy()
    df["hour"]          = df["timestamp"].dt.hour
    df["dow"]           = df["timestamp"].dt.dayofweek
    df["month"]         = df["timestamp"].dt.month
    df["is_weekend"]    = (df["dow"] >= 5).astype(int)
    df["is_business"]   = ((df["hour"] >= 8) & (df["hour"] <= 18) & (df["dow"] < 5)).astype(int)
    df["hour_sin"]      = np.sin(2 * np.pi * df["hour"] / 24)
    df["hour_cos"]      = np.cos(2 * np.pi * df["hour"] / 24)
    df["dow_sin"]       = np.sin(2 * np.pi * df["dow"] / 7)
    df["dow_cos"]       = np.cos(2 * np.pi * df["dow"] / 7)
    return df


def resample_hourly(df: pd.DataFrame, device_id: str) -> pd.DataFrame:
    """Return complete hourly series for one device, filling gaps."""
    dev = df[df["device_id"] == device_id].copy()
    dev = dev.set_index("timestamp")["energy_kwh"]
    dev = dev.resample("1h").mean()
    dev = dev.interpolate(method="time", limit=6)   # max 6h gap
    dev = dev.fillna(dev.median())
    return dev.reset_index().rename(columns={"energy_kwh": "y", "timestamp": "ds"})


def train_test_split_ts(
    series: pd.DataFrame, test_ratio: float = 0.15
) -> Tuple[pd.DataFrame, pd.DataFrame]:
    """Chronological train/test split (no shuffling)."""
    n = len(series)
    split = int(n * (1 - test_ratio))
    return series.iloc[:split], series.iloc[split:]


def evaluate_forecast(actual: np.ndarray, predicted: np.ndarray) -> dict:
    """Return MAE, RMSE, MAPE."""
    err = actual - predicted
    mae  = float(np.mean(np.abs(err)))
    rmse = float(np.sqrt(np.mean(err ** 2)))
    mask = actual != 0
    mape = float(np.mean(np.abs(err[mask] / actual[mask])) * 100) if mask.any() else None
    return {"mae": round(mae, 4), "rmse": round(rmse, 4), "mape": mape}
