import os
from pathlib import Path
from rag import router

import numpy as np
import pandas as pd
from fastapi import FastAPI, Query
from fastapi.middleware.cors import CORSMiddleware
from sklearn.compose import ColumnTransformer
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import OneHotEncoder

DATA = os.getenv("DATA_PATH", str(Path(__file__).resolve().parent.parent / "data" / "train.csv"))
CAT = ["hour_day", "month", "weather"]
NUM = ["year", "temp", "humidity", "windspeed", "holiday"]


def add_features(d):
    d["hour"] = d.datetime.dt.hour
    d["weekday"] = d.datetime.dt.dayofweek
    d["month"] = d.datetime.dt.month
    d["year"] = d.datetime.dt.year
    # lets the hourly pattern differ between working and non-working days
    d["hour_day"] = d.hour.astype(str) + "_" + d.workingday.astype(str)
    return d


df = pd.read_csv(DATA, parse_dates=["datetime"]).drop_duplicates("datetime")
df = add_features(df.sort_values("datetime").reset_index(drop=True))
df["humidity"] = df.humidity.replace(0, np.nan).ffill().bfill()

def build_model():
    encoder = ColumnTransformer(
        [("cat", OneHotEncoder(handle_unknown="ignore"), CAT)], remainder="passthrough")
    return make_pipeline(encoder, LinearRegression())


# chronological split: first 80% trains, last 20% tests
cut = int(len(df) * 0.8)
train, test = df.iloc[:cut], df.iloc[cut:]
model = build_model().fit(train[CAT + NUM], train["count"])
pred = np.clip(model.predict(test[CAT + NUM]), 0, None)
metrics = {
    "mae": round(float(mean_absolute_error(test["count"], pred)), 1),
    "rmse": round(float(np.sqrt(mean_squared_error(test["count"], pred))), 1),
    "r2": round(float(r2_score(test["count"], pred)), 3),
}

app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=[os.getenv("FRONTEND_URL", "http://localhost:5173")],
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(router)

def means(d, key):
    g = d.groupby(key)["count"].mean().round(1)
    return [{"name": int(k), "avg": float(v)} for k, v in g.items()]


@app.get("/api/health")
def health():
    return {"status": "Backend is working"}


@app.get("/api/dashboard")
def dashboard(start: str = "", end: str = "", season: int = 0, weather: int = 0,
              workingday: int = -1, page: int = Query(1, ge=1)):
    d = df
    if start:
        d = d[d.datetime >= pd.Timestamp(start)]
    if end:
        d = d[d.datetime < pd.Timestamp(end) + pd.Timedelta(days=1)]
    if season:
        d = d[d.season == season]
    if weather:
        d = d[d.weather == weather]
    if workingday >= 0:
        d = d[d.workingday == workingday]

    base = {"metrics": metrics,
            "range": [str(df.datetime.min().date()), str(df.datetime.max().date())]}
    if d.empty:
        return {**base, "empty": True}

    hourly = d.groupby("hour")["count"].mean()
    split = d.pivot_table(index="hour", columns="workingday", values="count", aggfunc="mean")
    heat = d.groupby(["weekday", "hour"])["count"].mean().round(0)
    cols = ["datetime", "season", "holiday", "workingday", "weather",
            "temp", "humidity", "windspeed", "count"]
    rows = d[cols].iloc[(page - 1) * 15: page * 15].copy()
    rows["datetime"] = rows.datetime.dt.strftime("%Y-%m-%d %H:%M")

    return {
        **base,
        "empty": False,
        "kpis": {
            "total": int(d["count"].sum()),
            "perHour": round(float(d["count"].mean()), 1),
            "perDay": round(float(d.groupby(d.datetime.dt.date)["count"].sum().mean()), 0),
            "peakHour": int(hourly.idxmax()),
            "from": str(d.datetime.min().date()),
            "to": str(d.datetime.max().date()),
        },
        "monthly": means(d, "month"),
        "weather": means(d, "weather"),
        "hourly": [{"name": int(h),
                    "working": round(float(r[1]), 1) if 1 in r and pd.notna(r[1]) else None,
                    "nonWorking": round(float(r[0]), 1) if 0 in r and pd.notna(r[0]) else None}
                   for h, r in split.iterrows()],
        "heatmap": [{"day": int(w), "hour": int(h), "avg": float(v)} for (w, h), v in heat.items()],
        "rows": rows.to_dict("records"),
        "pages": int(np.ceil(len(d) / 15)),
    }


@app.get("/api/predict")
def predict(date: str, hour: int = Query(..., ge=0, le=23), weather: int = Query(1, ge=1, le=4),
            temp: float = 20, humidity: float = Query(60, ge=0, le=100),
            windspeed: float = Query(10, ge=0), holiday: int = Query(0, ge=0, le=1)):
    when = pd.Timestamp(date) + pd.Timedelta(hours=hour)
    working = int(when.dayofweek < 5 and not holiday)
    x = add_features(pd.DataFrame([{
        "datetime": when, "workingday": working, "weather": weather, "temp": temp,
        "humidity": humidity, "windspeed": windspeed, "holiday": holiday}]))
    x["year"] = x.year.clip(df.year.min(), df.year.max())
    value = max(0.0, float(model.predict(x[CAT + NUM])[0]))
    return {"estimate": round(value)}
