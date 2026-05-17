# ⚡ Energy AI Platform

> AI-powered energy consumption forecasting, anomaly detection, peak prediction, optimization recommendations, and scenario simulation — full-stack with FastAPI + React.

---

## Table of Contents
1. [System Architecture](#system-architecture)
2. [Dataset Explanation](#dataset-explanation)
3. [Forecasting Methodology](#forecasting-methodology)
4. [Anomaly Detection Approach](#anomaly-detection-approach)
5. [Optimization Strategy](#optimization-strategy)
6. [Scenario Simulation](#scenario-simulation)
7. [API Documentation](#api-documentation)
8. [Quick Start](#quick-start)
9. [Tech Stack](#tech-stack)

---

## System Architecture

```
┌──────────────────────────────────────────────────────────────┐
│                        React Frontend                         │
│  Dashboard │ Forecast │ Anomaly │ Optimize │ Simulate │ Upload│
└─────────────────────────┬────────────────────────────────────┘
                          │ HTTP/REST
┌─────────────────────────▼────────────────────────────────────┐
│                    FastAPI Backend                             │
│  /upload  /forecast  /anomaly  /optimization  /simulation     │
│                  /dashboard                                   │
└──────┬──────────────────┬───────────────────────────┬────────┘
       │                  │                           │
┌──────▼──────┐  ┌────────▼────────┐      ┌──────────▼──────┐
│  ML Engine  │  │  Preprocessing  │      │   SQLite / PG   │
│  Forecast   │  │  & Feature Eng. │      │  (ORM layer)    │
│  Anomaly    │  └─────────────────┘      └─────────────────┘
│  Optimizer  │
│  Simulator  │
└─────────────┘
```

**Data flow:**
1. User uploads CSV (or generates synthetic data)
2. Backend validates, cleans, and stores readings in SQLite
3. User selects a device + parameters in the UI
4. FastAPI loads data from DB → calls the appropriate ML module
5. Results streamed back as JSON → rendered in Recharts

---

## Dataset Explanation

| Column       | Type      | Description                          |
|-------------|-----------|--------------------------------------|
| timestamp   | DateTime  | Hourly reading timestamp (UTC)       |
| device_id   | String    | Unique sensor / device identifier    |
| building_id | String    | Logical building grouping (optional) |
| energy_kwh  | Float     | Energy consumed in that hour (kWh)   |
| temperature | Float     | Ambient temperature °C (optional)    |
| humidity    | Float     | Relative humidity % (optional)       |

**Synthetic generator** (`app/utils/data_generator.py`) creates:
- Diurnal pattern (peaks at 9 AM and 7 PM)
- Weekend reduction (60% of weekday load)
- Seasonal variation (higher in summer/winter)
- 2% random anomaly injection (spikes & drops)

---

## Forecasting Methodology

Three interchangeable model backends, all producing point forecasts + 90% confidence intervals:

### 1. Gradient Boosting Regression (default)
- **Library:** scikit-learn `GradientBoostingRegressor`
- **Features:** Cyclical hour/DOW encoding (sin/cos), is_weekend, is_business_hours
- **Training:** Last 85% of series; 15% held out for error metrics
- **Strengths:** Fast, no stationarity requirement, interpretable features

### 2. ARIMA / SARIMAX
- **Library:** statsmodels `SARIMAX(2,1,2)(1,1,1)[24]`
- **Captures:** Autoregressive dependencies + 24-hour seasonal cycle
- **Strengths:** Strong for regular periodic patterns; probabilistic CI from model variance

### 3. Prophet
- **Library:** Meta `prophet`
- **Captures:** Multi-period seasonality (daily/weekly/yearly), change-points
- **Strengths:** Handles missing data gracefully; human-interpretable components

**Metrics reported:** MAE, RMSE, MAPE (computed on a held-out chronological test set)

---

## Anomaly Detection Approach

**Ensemble of three independent detectors — a reading is flagged if ≥ 2/3 agree:**

| Method          | Logic                                    | Sensitivity |
|-----------------|------------------------------------------|-------------|
| Z-score         | `|x − μ| / σ > 3`                       | Fast, global |
| IQR fence       | `x < Q1 − 2.5·IQR` or `x > Q3 + 2.5·IQR` | Robust to skew |
| Isolation Forest| Ensemble of random partitioning trees    | Contextual |

**Anomaly types classified:**
- `consumption_spike` — daytime reading >> 3σ above mean
- `night_spike` — spike between 22:00–05:00 (likely faulty device)
- `sensor_drop` — reading << 2.5σ below mean (sensor failure)
- `contextual_anomaly` — flagged by Isolation Forest in feature space

---

## Optimization Strategy

Pattern-mining generates four categories of recommendation:

| Category      | Detection Logic                                    | Example Output                          |
|---------------|----------------------------------------------------|-----------------------------------------|
| `load_balance`| Top-4 peak hours vs top-4 off-peak hours           | "Shift tasks from 19:00 to 03:00"       |
| `shutdown`    | Night-time avg > 30% of daytime avg               | "Enable sleep schedule — save 12 kWh/wk"|
| `schedule`    | Weekend avg > 60% of weekday avg                  | "Reduce weekend loads by 40%"           |
| `hvac`        | Static best-practice rule                          | "Pre-cool 30 min before occupancy"      |

Potential savings are calculated per recommendation and aggregated. Cost savings assume **$0.12/kWh** (configurable constant).

---

## Scenario Simulation

Applies parametric modifiers to recent historical data and computes delta:

| Parameter              | Mechanism                                     |
|------------------------|-----------------------------------------------|
| Occupancy change %     | `load × (1 + Δocc × 0.60)` — 60% load is occupancy-driven |
| Temperature delta °C   | `load × (1 + ΔT × 0.03)` — 3%/°C HVAC proxy |
| Device shutdown        | Target device load reduced by 90%             |
| Peak-hour reduction %  | Load during hours 6–9, 17–21 reduced by given % |

**Output metrics:**
- Simulated vs baseline kWh comparison chart
- Energy savings (kWh + %)
- Cost savings (USD at $0.12/kWh)
- CO₂ reduction (kg, using US grid avg 0.233 kg/kWh)

---

## API Documentation

Interactive docs available at **`http://localhost:8000/api/docs`**

| Endpoint                          | Method | Description                              |
|-----------------------------------|--------|------------------------------------------|
| `/api/upload/csv`                 | POST   | Upload energy CSV (multipart)            |
| `/api/upload/generate-sample`     | POST   | Generate & load synthetic dataset        |
| `/api/dashboard/summary`          | GET    | KPI summary (devices, totals, peak hour) |
| `/api/dashboard/historical`       | GET    | Hourly historical data (filterable)      |
| `/api/dashboard/devices`          | GET    | List of all device IDs                   |
| `/api/forecast`                   | POST   | Run forecast (device, horizon, model)    |
| `/api/forecast/devices`           | GET    | Alias for device list                    |
| `/api/anomaly/{device_id}`        | GET    | Anomaly detection results for a device   |
| `/api/optimization`               | GET    | Optimization recommendations             |
| `/api/simulation`                 | POST   | Run scenario simulation                  |

---

## Quick Start

### Option A — Docker (recommended)
```bash
git clone <repo>
cd energy-ai
docker compose up --build
# Frontend: http://localhost:3000
# API docs: http://localhost:8000/api/docs
```

### Option B — Manual

**Backend**
```bash
cd backend
python -m venv venv && source venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

**Frontend**
```bash
cd frontend
npm install
npm run dev          # http://localhost:3000
```

### First Steps
1. Open **http://localhost:3000**
2. Navigate to **Data Upload** → click **Generate Sample Dataset**
3. Explore **Forecast**, **Anomalies**, **Optimization**, **Simulation**

---

## Tech Stack

| Layer        | Technology                          |
|-------------|-------------------------------------|
| Backend      | Python 3.11, FastAPI, Uvicorn       |
| Database     | SQLite (swap to PostgreSQL)         |
| ML           | scikit-learn, statsmodels, Prophet  |
| Frontend     | React 18, Vite, React Router        |
| Charts       | Recharts                            |
| Icons        | Lucide React                        |
| Container    | Docker, Docker Compose, Nginx       |

---

## Edge Cases Handled

- **Missing timestamps** — interpolated with `method='time'`, capped at 6h gap
- **Sparse sensor data** — filled with median; min 48 readings required
- **Sudden spikes** — caught by Z-score + IQR + Isolation Forest ensemble
- **Invalid CSV uploads** — validated against required columns before insert
- **Negative energy values** — filtered out in cleaning step
- **Duplicate readings** — deduplicated by (timestamp, device_id)
- **Division by zero** — guarded with `+ 1e-6` epsilon in all ratio calculations
