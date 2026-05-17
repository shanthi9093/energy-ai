"""
Forecasting module supporting three model backends:
  1. Prophet  – handles seasonality, holidays automatically
  2. ARIMA    – classic statsmodels SARIMAX
  3. Regression – scikit-learn GradientBoosting with time features
"""
import numpy as np
import pandas as pd
from datetime import timedelta
from typing import List, Dict, Any

from app.utils.preprocessing import resample_hourly, train_test_split_ts, evaluate_forecast


# ── Horizon helpers ──────────────────────────────────────────────────────────

HORIZON_HOURS = {"24h": 24, "7d": 168, "30d": 720}


def _make_future_df(last_ts: pd.Timestamp, hours: int) -> pd.DataFrame:
    future = pd.date_range(last_ts + timedelta(hours=1), periods=hours, freq="1h")
    return pd.DataFrame({"ds": future})


# ── Prophet ──────────────────────────────────────────────────────────────────

def forecast_prophet(series: pd.DataFrame, hours: int) -> Dict[str, Any]:
    try:
        from prophet import Prophet
    except ImportError:
        raise ValueError(
            "Prophet is not installed in this deployment. "
            "Please choose 'regression' or 'arima' model instead."
        )

    train, test = train_test_split_ts(series)
    model = Prophet(
        yearly_seasonality=True,
        weekly_seasonality=True,
        daily_seasonality=True,
        changepoint_prior_scale=0.05,
        interval_width=0.90,
    )
    model.fit(train)

    # Metrics on held-out test set
    test_future = model.make_future_dataframe(periods=len(test), freq="h")
    test_pred = model.predict(test_future).tail(len(test))
    metrics = evaluate_forecast(test["y"].values, test_pred["yhat"].values)

    # Real forecast
    future = _make_future_df(series["ds"].iloc[-1], hours)
    forecast = model.predict(future)
    return {
        "timestamps": forecast["ds"].tolist(),
        "predicted":  forecast["yhat"].clip(lower=0).tolist(),
        "lower_ci":   forecast["yhat_lower"].clip(lower=0).tolist(),
        "upper_ci":   forecast["yhat_upper"].clip(lower=0).tolist(),
        "metrics":    metrics,
    }


# ── ARIMA / SARIMAX ──────────────────────────────────────────────────────────

def forecast_arima(series: pd.DataFrame, hours: int) -> Dict[str, Any]:
    from statsmodels.tsa.statespace.sarimax import SARIMAX
    import warnings
    warnings.filterwarnings("ignore")

    train, test = train_test_split_ts(series)
    y_train = train["y"].values

    model = SARIMAX(y_train, order=(2, 1, 2), seasonal_order=(1, 1, 1, 24),
                    enforce_stationarity=False, enforce_invertibility=False)
    fit = model.fit(disp=False)

    # Test metrics
    test_pred = fit.forecast(len(test))
    metrics = evaluate_forecast(test["y"].values, np.clip(test_pred, 0, None))

    # Future forecast
    future_pred = fit.forecast(hours)
    future_ts   = _make_future_df(series["ds"].iloc[-1], hours)["ds"]
    forecast_obj = fit.get_forecast(hours)
    conf = forecast_obj.conf_int(alpha=0.10)
    # conf may be ndarray or DataFrame depending on statsmodels version
    if hasattr(conf, 'iloc'):
        lower = np.clip(conf.iloc[:, 0].values, 0, None)
        upper = np.clip(conf.iloc[:, 1].values, 0, None)
    else:
        lower = np.clip(conf[:, 0], 0, None)
        upper = np.clip(conf[:, 1], 0, None)

    return {
        "timestamps": future_ts.tolist(),
        "predicted":  np.clip(future_pred, 0, None).tolist(),
        "lower_ci":   lower.tolist(),
        "upper_ci":   upper.tolist(),
        "metrics":    metrics,
    }


# ── Gradient Boosting Regression ─────────────────────────────────────────────

def forecast_regression(series: pd.DataFrame, hours: int) -> Dict[str, Any]:
    from sklearn.ensemble import GradientBoostingRegressor
    from app.utils.preprocessing import add_time_features

    enriched = series.copy().rename(columns={"ds": "timestamp", "y": "energy_kwh"})
    enriched = add_time_features(enriched)

    features = ["hour_sin", "hour_cos", "dow_sin", "dow_cos", "is_weekend", "is_business"]
    X = enriched[features].values
    y = enriched["energy_kwh"].values

    split = int(len(X) * 0.85)
    X_train, X_test = X[:split], X[split:]
    y_train, y_test = y[:split], y[split:]

    model = GradientBoostingRegressor(n_estimators=200, learning_rate=0.05,
                                       max_depth=4, random_state=42)
    model.fit(X_train, y_train)
    metrics = evaluate_forecast(y_test, np.clip(model.predict(X_test), 0, None))

    future_ts = _make_future_df(series["ds"].iloc[-1], hours)["ds"]
    future_df = pd.DataFrame({"timestamp": future_ts, "energy_kwh": 0})
    future_df = add_time_features(future_df)
    preds = np.clip(model.predict(future_df[features].values), 0, None)

    # Rough CI via ±15%
    return {
        "timestamps": future_ts.tolist(),
        "predicted":  preds.tolist(),
        "lower_ci":   (preds * 0.85).tolist(),
        "upper_ci":   (preds * 1.15).tolist(),
        "metrics":    metrics,
    }


# ── Dispatcher ───────────────────────────────────────────────────────────────

def run_forecast(
    df: pd.DataFrame,
    device_id: str,
    horizon: str = "24h",
    model: str = "prophet",
) -> Dict[str, Any]:
    hours  = HORIZON_HOURS[horizon]
    series = resample_hourly(df, device_id)
    if len(series) < 48:
        raise ValueError(f"Insufficient data for {device_id} – need ≥48 h")

    if model == "prophet":
        result = forecast_prophet(series, hours)
    elif model == "arima":
        result = forecast_arima(series, hours)
    else:
        result = forecast_regression(series, hours)

    # Identify predicted peak hours
    pred_df = pd.DataFrame({"ts": result["timestamps"], "kwh": result["predicted"]})
    pred_df["hour"] = pd.to_datetime(pred_df["ts"]).dt.strftime("%Y-%m-%d %H:00")
    top_peaks = pred_df.nlargest(5, "kwh")["hour"].tolist()

    return {
        **result,
        "peak_hours": top_peaks,
        "total_kwh":  round(sum(result["predicted"]), 2),
    }
