"""
Synthetic energy dataset generator.
Produces realistic energy readings with:
  - Diurnal (day/night) patterns
  - Weekly seasonality
  - Temperature correlation
  - Random anomaly injection
"""
import pandas as pd
import numpy as np
from datetime import datetime, timedelta


def generate_energy_dataset(
    n_devices: int = 4,
    days: int = 90,
    freq: str = "1h",
    anomaly_rate: float = 0.02,
    seed: int = 42,
) -> pd.DataFrame:
    """Return a DataFrame with synthetic hourly energy readings."""
    rng = np.random.default_rng(seed)
    start = datetime(2024, 1, 1)
    timestamps = pd.date_range(start, periods=days * 24, freq=freq)

    devices = [f"DEV_{i:03d}" for i in range(1, n_devices + 1)]
    buildings = {d: f"BLDG_{(i % 2) + 1}" for i, d in enumerate(devices)}

    records = []
    for dev in devices:
        base_load = rng.uniform(2.0, 8.0)          # kWh baseline per device
        for ts in timestamps:
            hour  = ts.hour
            dow   = ts.dayofweek                    # 0=Mon
            month = ts.month

            # Diurnal pattern: peaks 8-10 AM and 6-9 PM
            diurnal = (
                1.0
                + 0.5 * np.exp(-((hour - 9) ** 2) / 8)
                + 0.6 * np.exp(-((hour - 19) ** 2) / 6)
                - 0.3 * (hour < 6 or hour > 22)
            )

            # Weekend reduction
            weekend_factor = 0.6 if dow >= 5 else 1.0

            # Seasonal: higher in summer & winter
            seasonal = 1.0 + 0.2 * np.cos((month - 7) * np.pi / 6)

            # Temperature (synthetic)
            temperature = 15 + 10 * np.sin((hour - 6) * np.pi / 12) + rng.normal(0, 2)

            energy = base_load * diurnal * weekend_factor * seasonal
            energy += rng.normal(0, 0.3)            # Gaussian noise
            energy = max(0.1, energy)

            # Inject anomalies
            is_anomaly = rng.random() < anomaly_rate
            if is_anomaly:
                spike_type = rng.choice(["spike", "drop"])
                energy = energy * (4 if spike_type == "spike" else 0.1)

            records.append({
                "timestamp":   ts,
                "device_id":   dev,
                "building_id": buildings[dev],
                "energy_kwh":  round(energy, 4),
                "temperature": round(temperature, 2),
                "humidity":    round(rng.uniform(30, 80), 2),
            })

    df = pd.DataFrame(records)
    df["timestamp"] = pd.to_datetime(df["timestamp"])
    return df


def save_sample_csv(path: str = "data/sample_energy_data.csv"):
    df = generate_energy_dataset()
    df.to_csv(path, index=False)
    print(f"Saved {len(df):,} rows to {path}")
    return df


if __name__ == "__main__":
    save_sample_csv()
