"""
Database configuration using SQLAlchemy + SQLite (swap URL for PostgreSQL)
"""
from sqlalchemy import create_engine, Column, Integer, Float, String, DateTime, Boolean, Text
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker
from datetime import datetime

from app.config import DATABASE_URL as _DB_URL
DATABASE_URL = _DB_URL
# PostgreSQL: DATABASE_URL = "postgresql://user:password@localhost/energy_ai"

_connect_args = {"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {}
engine = create_engine(DATABASE_URL, connect_args=_connect_args)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


# ── ORM Models ──────────────────────────────────────────────────────────────

class EnergyReading(Base):
    __tablename__ = "energy_readings"
    id          = Column(Integer, primary_key=True, index=True)
    timestamp   = Column(DateTime, nullable=False, index=True)
    device_id   = Column(String(64), nullable=False, index=True)
    building_id = Column(String(64), nullable=True)
    energy_kwh  = Column(Float, nullable=False)
    temperature = Column(Float, nullable=True)
    humidity    = Column(Float, nullable=True)
    created_at  = Column(DateTime, default=datetime.utcnow)


class ForecastResult(Base):
    __tablename__ = "forecast_results"
    id          = Column(Integer, primary_key=True, index=True)
    device_id   = Column(String(64), nullable=False)
    horizon     = Column(String(16), nullable=False)   # 24h / 7d / 30d
    forecast_ts = Column(DateTime, nullable=False)
    predicted   = Column(Float, nullable=False)
    lower_ci    = Column(Float, nullable=True)
    upper_ci    = Column(Float, nullable=True)
    model_used  = Column(String(32), nullable=True)
    created_at  = Column(DateTime, default=datetime.utcnow)


class AnomalyRecord(Base):
    __tablename__ = "anomaly_records"
    id             = Column(Integer, primary_key=True, index=True)
    timestamp      = Column(DateTime, nullable=False)
    device_id      = Column(String(64), nullable=False)
    energy_kwh     = Column(Float, nullable=False)
    anomaly_score  = Column(Float, nullable=True)
    anomaly_type   = Column(String(64), nullable=True)
    is_anomaly     = Column(Boolean, default=False)
    description    = Column(Text, nullable=True)
    created_at     = Column(DateTime, default=datetime.utcnow)


class Recommendation(Base):
    __tablename__ = "recommendations"
    id          = Column(Integer, primary_key=True, index=True)
    device_id   = Column(String(64), nullable=True)
    category    = Column(String(64), nullable=False)   # load_balance / schedule / shutdown
    priority    = Column(String(16), nullable=False)   # high / medium / low
    title       = Column(String(256), nullable=False)
    description = Column(Text, nullable=False)
    savings_kwh = Column(Float, nullable=True)
    savings_pct = Column(Float, nullable=True)
    created_at  = Column(DateTime, default=datetime.utcnow)


# ── Dependency ───────────────────────────────────────────────────────────────

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
