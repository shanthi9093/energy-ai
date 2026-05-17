"""
Anomaly Detection Engine — three layered methods:
  1. Z-score   – fast statistical baseline
  2. IQR fence – robust to skew
  3. Isolation Forest – ML-based, catches contextual anomalies

All three vote; a reading is anomalous if ≥2 methods flag it.
"""
import numpy as np
import pandas as pd
from typing import Dict, Any, List
from sklearn.ensemble import IsolationForest
from sklearn.preprocessing import StandardScaler

from app.utils.preprocessing import resample_hourly, add_time_features


# ── Individual detectors ──────────────────────────────────────────────────────

def _zscore_flags(values: np.ndarray, threshold: float = 3.0) -> np.ndarray:
    mean, std = values.mean(), values.std()
    if std == 0:
        return np.zeros(len(values), dtype=bool)
    z = np.abs((values - mean) / std)
    return z > threshold


def _iqr_flags(values: np.ndarray, k: float = 2.5) -> np.ndarray:
    q1, q3 = np.percentile(values, 25), np.percentile(values, 75)
    iqr = q3 - q1
    return (values < q1 - k * iqr) | (values > q3 + k * iqr)


def _isolation_flags(df: pd.DataFrame) -> np.ndarray:
    enriched = add_time_features(df.rename(columns={"ds": "timestamp", "y": "energy_kwh"}))
    features = ["energy_kwh", "hour_sin", "hour_cos", "dow_sin", "dow_cos"]
    X = enriched[features].values
    X_scaled = StandardScaler().fit_transform(X)
    iso = IsolationForest(contamination=0.03, n_estimators=100, random_state=42)
    preds = iso.fit_predict(X_scaled)  # -1 = anomaly
    scores = iso.score_samples(X_scaled)
    return preds == -1, scores


# ── Anomaly classification ────────────────────────────────────────────────────

def _classify(row: pd.Series, mean: float, std: float) -> str:
    val = float(row["y"])
    if val > mean + 3 * std:
        hour = pd.to_datetime(row["ds"]).hour
        if 22 <= hour or hour <= 5:
            return "night_spike"
        return "consumption_spike"
    if val < mean - 2.5 * std:
        return "sensor_drop"
    return "contextual_anomaly"


# ── Main entry ────────────────────────────────────────────────────────────────

def detect_anomalies(df: pd.DataFrame, device_id: str) -> Dict[str, Any]:
    series = resample_hourly(df, device_id)
    if len(series) < 48:
        raise ValueError("Insufficient data for anomaly detection")

    values = series["y"].values
    mean, std = values.mean(), values.std()

    z_flag   = _zscore_flags(values)
    iqr_flag = _iqr_flags(values)
    iso_flag, iso_scores = _isolation_flags(series)

    # Ensemble vote (at least 2 of 3)
    votes     = z_flag.astype(int) + iqr_flag.astype(int) + iso_flag.astype(int)
    is_anomaly = votes >= 2

    anomaly_rows: List[Dict] = []
    alerts: List[str] = []

    for i, row in series.iterrows():
        anom = bool(is_anomaly[i])
        score = float(iso_scores[i]) if i < len(iso_scores) else 0.0
        atype = _classify(row, mean, std) if anom else None
        desc  = None
        val   = float(row["y"])

        if anom:
            desc = f"{atype.replace('_', ' ').title()} detected at {row['ds'].strftime('%Y-%m-%d %H:%M')}"
            if val > mean * 3:
                alerts.append(
                    f"⚠️ CRITICAL: Device {device_id} consumed {val:.1f} kWh "
                    f"at {row['ds'].strftime('%Y-%m-%d %H:%M')} (3× normal)"
                )

        anomaly_rows.append({
            "timestamp":    row["ds"],
            "device_id":    device_id,
            "energy_kwh":   round(val, 4),
            "anomaly_score": round(score, 4),
            "is_anomaly":   anom,
            "anomaly_type": atype,
            "description":  desc,
        })

    anomaly_df = pd.DataFrame(anomaly_rows)
    n_anomalies = int(is_anomaly.sum())

    return {
        "device_id":       device_id,
        "total_anomalies": n_anomalies,
        "anomaly_rate_pct": round(n_anomalies / len(series) * 100, 2),
        "anomalies":       anomaly_rows,
        "alerts":          list(set(alerts)),
    }
