"""
/api/upload – CSV dataset ingest endpoint.
Validates, cleans, and persists energy readings to the database.
"""
import io
import pandas as pd
from fastapi import APIRouter, File, UploadFile, HTTPException, Depends
from sqlalchemy.orm import Session

from app.database import get_db, EnergyReading
from app.utils.preprocessing import load_and_clean
from app.utils.data_generator import generate_energy_dataset
from app.schemas.schemas import UploadResponse

router = APIRouter()

REQUIRED_COLS = {"timestamp", "device_id", "energy_kwh"}


def _df_to_db(df: pd.DataFrame, db: Session) -> int:
    db.query(EnergyReading).delete()   # replace strategy (simple demo)
    rows = []
    for _, r in df.iterrows():
        rows.append(EnergyReading(
            timestamp=r["timestamp"],
            device_id=r["device_id"],
            building_id=r.get("building_id"),
            energy_kwh=float(r["energy_kwh"]),
            temperature=float(r["temperature"]) if pd.notna(r.get("temperature")) else None,
            humidity=float(r["humidity"]) if pd.notna(r.get("humidity")) else None,
        ))
    db.bulk_save_objects(rows)
    db.commit()
    return len(rows)


@router.post("/csv", response_model=UploadResponse)
async def upload_csv(file: UploadFile = File(...), db: Session = Depends(get_db)):
    if not file.filename.endswith(".csv"):
        raise HTTPException(400, "Only CSV files are accepted")

    content = await file.read()
    try:
        df = pd.read_csv(io.StringIO(content.decode("utf-8")))
    except Exception as e:
        raise HTTPException(400, f"Could not parse CSV: {e}")

    missing = REQUIRED_COLS - set(df.columns)
    if missing:
        raise HTTPException(400, f"Missing required columns: {missing}")

    df = load_and_clean(df)
    if len(df) == 0:
        raise HTTPException(400, "No valid rows after cleaning")

    n = _df_to_db(df, db)
    devices = df["device_id"].unique().tolist()
    return UploadResponse(
        message="Dataset uploaded successfully",
        rows_inserted=n,
        devices_found=devices,
        date_range={"start": str(df["timestamp"].min()), "end": str(df["timestamp"].max())},
    )


@router.post("/generate-sample", response_model=UploadResponse)
def generate_sample(db: Session = Depends(get_db)):
    """Generate and load a synthetic dataset (for demo purposes)."""
    df = generate_energy_dataset(n_devices=4, days=90)
    n = _df_to_db(df, db)
    devices = df["device_id"].unique().tolist()
    return UploadResponse(
        message="Sample dataset generated",
        rows_inserted=n,
        devices_found=devices,
        date_range={"start": str(df["timestamp"].min()), "end": str(df["timestamp"].max())},
    )
