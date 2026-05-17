"""
Optimization Recommendations Engine.
Analyzes historical patterns and generates actionable energy-saving strategies.
"""
import pandas as pd
import numpy as np
from typing import List, Dict, Any, Optional

from app.utils.preprocessing import resample_hourly, add_time_features


# ── Rule-based + data-driven recommendation generators ──────────────────────

def _peak_shift_recommendations(hourly: pd.DataFrame, device_id: str) -> List[Dict]:
    """Identify high-cost peak hours and recommend shifting."""
    enriched = add_time_features(hourly.rename(columns={"ds": "timestamp", "y": "energy_kwh"}))
    by_hour = enriched.groupby("hour")["energy_kwh"].mean()
    peak_hours = by_hour.nlargest(4).index.tolist()
    off_peak   = by_hour.nsmallest(4).index.tolist()

    peak_str = ", ".join(f"{h:02d}:00" for h in sorted(peak_hours))
    off_str  = ", ".join(f"{h:02d}:00" for h in sorted(off_peak))
    avg_peak  = float(by_hour[peak_hours].mean())
    avg_off   = float(by_hour[off_peak].mean())
    saving    = round((avg_peak - avg_off) * 4, 2)   # 4 h of potential shift

    return [{
        "category":    "load_balance",
        "priority":    "high",
        "title":       f"Shift peak loads from {peak_str}",
        "description": (
            f"Device {device_id} consumes on average {avg_peak:.2f} kWh during "
            f"peak hours ({peak_str}). Shifting heavy tasks to off-peak "
            f"hours ({off_str}) could save approximately {saving:.1f} kWh/day."
        ),
        "savings_kwh": saving,
        "savings_pct": round(saving / (avg_peak * 24 + 1e-6) * 100, 1),
    }]


def _night_idle_recommendations(hourly: pd.DataFrame, device_id: str) -> List[Dict]:
    """Flag excessive night-time consumption."""
    enriched = add_time_features(hourly.rename(columns={"ds": "timestamp", "y": "energy_kwh"}))
    night = enriched[enriched["hour"].isin(range(23, 24)) | enriched["hour"].isin(range(0, 6))]
    day   = enriched[enriched["hour"].isin(range(8, 20))]
    avg_night = float(night["energy_kwh"].mean())
    avg_day   = float(day["energy_kwh"].mean())

    recs = []
    if avg_night > avg_day * 0.3:   # night >30% of daytime is suspicious
        saving = round(avg_night * 0.7 * 7, 2)
        recs.append({
            "category":    "shutdown",
            "priority":    "medium",
            "title":       f"Reduce night-time idle consumption on {device_id}",
            "description": (
                f"Night-time (23:00–06:00) average is {avg_night:.2f} kWh — "
                f"{avg_night/avg_day*100:.0f}% of daytime usage. "
                f"Enabling sleep/shutdown schedules could save ~{saving:.1f} kWh/week."
            ),
            "savings_kwh": saving,
            "savings_pct": round(saving / (avg_night * 7 * 7 + 1e-6) * 100, 1),
        })
    return recs


def _weekend_recommendations(hourly: pd.DataFrame, device_id: str) -> List[Dict]:
    """Detect weekday vs weekend inefficiency."""
    enriched = add_time_features(hourly.rename(columns={"ds": "timestamp", "y": "energy_kwh"}))
    weekday = enriched[enriched["is_weekend"] == 0]["energy_kwh"].mean()
    weekend = enriched[enriched["is_weekend"] == 1]["energy_kwh"].mean()

    recs = []
    if weekend > weekday * 0.6:
        saving = round((weekend - weekday * 0.2) * 48, 2)
        recs.append({
            "category":    "schedule",
            "priority":    "low",
            "title":       f"Implement weekend power schedule for {device_id}",
            "description": (
                f"Weekend usage ({weekend:.2f} kWh/h) is {weekend/weekday*100:.0f}% "
                f"of weekday usage. Auto-scheduling reduced loads on weekends "
                f"could save ~{saving:.1f} kWh/month."
            ),
            "savings_kwh": saving,
            "savings_pct": round(saving / (weekend * 48 * 4 + 1e-6) * 100, 1),
        })
    return recs


def _hvac_recommendations(device_id: str, temperature_available: bool = False) -> List[Dict]:
    """Static HVAC optimization advice."""
    return [{
        "category":    "schedule",
        "priority":    "medium",
        "title":       "Optimize HVAC scheduling based on occupancy prediction",
        "description": (
            "Pre-cool or pre-heat the building 30 minutes before peak occupancy "
            "rather than running HVAC continuously. Predictive HVAC control can "
            "reduce HVAC energy by 15–25%."
        ),
        "savings_kwh": None,
        "savings_pct": 20.0,
    }]


# ── Main entry ────────────────────────────────────────────────────────────────

def generate_recommendations(
    df: pd.DataFrame, device_id: Optional[str] = None
) -> Dict[str, Any]:
    """
    Generate optimization recommendations for one device or all devices.
    """
    devices = [device_id] if device_id else df["device_id"].unique().tolist()
    all_recs: List[Dict] = []
    rec_id = 1

    for dev in devices:
        try:
            series = resample_hourly(df, dev)
        except Exception:
            continue

        recs = (
            _peak_shift_recommendations(series, dev)
            + _night_idle_recommendations(series, dev)
            + _weekend_recommendations(series, dev)
            + _hvac_recommendations(dev)
        )
        for r in recs:
            r["id"] = rec_id
            r["device_id"] = dev
            all_recs.append(r)
            rec_id += 1

    total_kwh = sum(r["savings_kwh"] for r in all_recs if r.get("savings_kwh"))
    avg_pct   = np.mean([r["savings_pct"] for r in all_recs if r.get("savings_pct")]) if all_recs else 0

    return {
        "device_id":             device_id,
        "total_recommendations": len(all_recs),
        "potential_savings_kwh": round(total_kwh, 2),
        "potential_savings_pct": round(float(avg_pct), 2),
        "recommendations":       all_recs,
    }
