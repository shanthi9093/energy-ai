"""
AI-Based Energy Consumption Forecasting & Optimization System
Main FastAPI Application Entry Point
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
import uvicorn

from app.config import ALLOWED_ORIGINS
from app.api import forecast, anomaly, optimization, simulation, upload, dashboard
from app.database import engine, Base

# Create all tables
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="Energy AI Platform",
    description="AI-powered energy consumption forecasting, anomaly detection, and optimization",
    version="1.0.0",
    docs_url="/api/docs",
    redoc_url="/api/redoc"
)

# Middleware
app.add_middleware(GZipMiddleware, minimum_size=1000)
app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Routers
app.include_router(upload.router,       prefix="/api/upload",       tags=["Data Upload"])
app.include_router(forecast.router,     prefix="/api/forecast",     tags=["Forecasting"])
app.include_router(anomaly.router,      prefix="/api/anomaly",      tags=["Anomaly Detection"])
app.include_router(optimization.router, prefix="/api/optimization", tags=["Optimization"])
app.include_router(simulation.router,   prefix="/api/simulation",   tags=["Scenario Simulation"])
app.include_router(dashboard.router,    prefix="/api/dashboard",    tags=["Dashboard"])


@app.get("/")
def root():
    return {
        "status": "online",
        "service": "Energy AI Platform",
        "version": "1.0.0",
        "docs": "/api/docs"
    }


@app.get("/api/health")
def health():
    return {"status": "healthy"}


if __name__ == "__main__":
    uvicorn.run("app.main:app", host="0.0.0.0", port=8000, reload=True)
