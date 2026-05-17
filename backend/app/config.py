"""
Central configuration — reads from backend/.env via python-dotenv.
All modules import from here instead of hardcoding values.
"""
import os
from dotenv import load_dotenv

# Load .env from the backend directory (works both locally and in Docker)
load_dotenv(dotenv_path=os.path.join(os.path.dirname(__file__), '..', '.env'))

# ── Database ──────────────────────────────────────────────────────
DATABASE_URL: str = os.getenv("DATABASE_URL", "sqlite:///./energy_ai.db")

# ── App ───────────────────────────────────────────────────────────
APP_HOST: str  = os.getenv("APP_HOST", "0.0.0.0")
APP_PORT: int  = int(os.getenv("APP_PORT", "8000"))
APP_ENV:  str  = os.getenv("APP_ENV", "development")

# ── CORS ──────────────────────────────────────────────────────────
_origins_raw: str = os.getenv(
    "ALLOWED_ORIGINS",
    "http://localhost:3000,http://localhost:5173"
)
ALLOWED_ORIGINS: list = [o.strip() for o in _origins_raw.split(",")]

# ── ML / Business ─────────────────────────────────────────────────
ELECTRICITY_COST_PER_KWH: float = float(os.getenv("ELECTRICITY_COST_PER_KWH", "0.12"))
CO2_KG_PER_KWH:           float = float(os.getenv("CO2_KG_PER_KWH", "0.233"))
ANOMALY_CONTAMINATION:    float = float(os.getenv("ANOMALY_CONTAMINATION", "0.03"))
MAX_GAP_HOURS:            int   = int(os.getenv("MAX_GAP_INTERPOLATION_HOURS", "6"))
