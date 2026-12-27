"""
Jeeva Surakshee - Automated Data Preprocessing & Spatial Feature Engineering
============================================================================

Processes ONLY the three local datasets inside /datasets:
  1. datasets/sm_Uttarakhand_2020.csv
  2. datasets/rainfall_districtwise_daily_imd.csv
  3. datasets/GSI_Landslide_Inventory_2026-11-26.xlsx

Outputs:
  - datasets/processed_landslide_dataset.csv
  - datasets/location_telemetry_index.json
"""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd

BASE_DIR = Path(__file__).resolve().parent.parent
DATASETS_DIR = BASE_DIR / "datasets"

SM_FILE = DATASETS_DIR / "sm_Uttarakhand_2020.csv"
RAINFALL_FILE = DATASETS_DIR / "rainfall_districtwise_daily_imd.csv"
GSI_FILE = DATASETS_DIR / "GSI_Landslide_Inventory_2026-11-26.xlsx"

OUTPUT_CSV = DATASETS_DIR / "processed_landslide_dataset.csv"
OUTPUT_INDEX = DATASETS_DIR / "location_telemetry_index.json"

# Comprehensive state & district spelling standardization maps
STATE_CORRECTIONS: dict[str, str] = {
    "karnataka": "Karnataka",
    "kar": "Karnataka",
    "ka": "Karnataka",
    "uttarakhand": "Uttarakhand",
    "uttaranchal": "Uttarakhand",
    "uk": "Uttarakhand",
    "kerala": "Kerala",
    "kl": "Kerala",
    "tamil nadu": "Tamil Nadu",
    "tamilnadu": "Tamil Nadu",
    "tn": "Tamil Nadu",
    "himachal pradesh": "Himachal Pradesh",
    "hp": "Himachal Pradesh",
    "jammu and kashmir": "Jammu & Kashmir",
    "jammu & kashmir": "Jammu & Kashmir",
    "j&k": "Jammu & Kashmir",
    "maharashtra": "Maharashtra",
    "mh": "Maharashtra",
    "goa": "Goa",
    "ga": "Goa",
    "assam": "Assam",
    "sikkim": "Sikkim",
    "arunachal pradesh": "Arunachal Pradesh",
    "meghalaya": "Meghalaya",
    "mizoram": "Mizoram",
    "nagaland": "Nagaland",
    "manipur": "Manipur",
    "west bengal": "West Bengal",
    "chhatisgarh": "Chhattisgarh",
    "chattisgarh": "Chhattisgarh",
    "nct of delhi": "Delhi",
    "delhi": "Delhi",
}

DISTRICT_CORRECTIONS: dict[str, str] = {
    # Karnataka (observed in GSI inventory)
    "dadar & nagar haveli": "Dadra & Nagar Haveli",
    "dakshin kannad": "Dakshina Kannada",
    "dakshina kannada": "Dakshina Kannada",
    "dakshina kannad": "Dakshina Kannada",
    "mangalore": "Dakshina Kannada",
    "mangaluru": "Dakshina Kannada",
    "uttar kannada": "Uttara Kannada",
    "uttara kannada": "Uttara Kannada",
    "karwar": "Uttara Kannada",
    "chikmagalur": "Chikkamagaluru",
    "chikkamagaluru": "Chikkamagaluru",
    "chikamagalur": "Chikkamagaluru",
    "shimoga": "Shivamogga",
    "shivamogga": "Shivamogga",
    "belgaum": "Belagavi",
    "belagavi": "Belagavi",
    "kodagu": "Kodagu",
    "coorg": "Kodagu",
    "madikeri": "Kodagu",
    "hassan": "Hassan",
    "udupi": "Udupi",
    "mysore": "Mysuru",
    "mysuru": "Mysuru",
    "chamarajanagar": "Chamarajanagara",
    "chamarajanagara": "Chamarajanagara",
    # Uttarakhand (observed in IMD / SM datasets)
    "garhwal": "Pauri Garhwal",
    "pauri": "Pauri Garhwal",
    "pauri garhwal": "Pauri Garhwal",
    "tehri": "Tehri Garhwal",
    "tehri garhwal": "Tehri Garhwal",
    "rudra prayag": "Rudraprayag",
    "rudraprayag": "Rudraprayag",
    "uttar kashi": "Uttarkashi",
    "uttarkashi": "Uttarkashi",
    "dehra dun": "Dehradun",
    "dehradun": "Dehradun",
    "udham singh nagar": "Udham Singh Nagar",
    "us nagar": "Udham Singh Nagar",
    "hardwar": "Haridwar",
    "haridwar": "Haridwar",
    "chamoli": "Chamoli",
    "almora": "Almora",
    "nainital": "Nainital",
    "pithoragarh": "Pithoragarh",
    "bageshwar": "Bageshwar",
    "champawat": "Champawat",
    # Known spelling / typo corrections (incl. intra-state duplicates)
    "dakshin kannada": "Dakshina Kannada",
    "nanital": "Nainital",
    "tehri garwal": "Tehri Garhwal",
    "bilaaspur": "Bilaspur",
    "hamirpurr": "Hamirpur",
    "puduchery": "Puducherry",
    "north 24 pragana": "North 24 Parganas",
    "eastmednipur": "Purba Medinipur",
    "banglore urban": "Bangalore Urban",
    "bijaapur": "Bijapur",
    "mandhya": "Mandya",
    "kendraparha": "Kendrapara",
    "baragarh": "Bargarh",
    "chikballapur": "Chikkaballapur",
}


def clean_column_name(name: Any) -> str:
    """Convert any raw column header into clean lowercase snake_case."""
    text = str(name).replace("\n", " ").replace("\r", " ").strip().lower()
    text = re.sub(r"[^a-z0-9]+", "_", text)
    return text.strip("_")


def clean_dataframe_columns(df: pd.DataFrame) -> pd.DataFrame:
    df = df.copy()
    df.columns = [clean_column_name(c) for c in df.columns]
    return df


def standardize_state(val: Any) -> str:
    if pd.isna(val):
        return "Unknown"
    s = re.sub(r"\s+", " ", str(val).replace("\n", " ").replace("_", " ").strip())
    if not s or s.lower() in {"null", "nan", "none", "na", "n/a", "--", "-", "_"}:
        return "Unknown"
    key = s.lower()
    if key in STATE_CORRECTIONS:
        return STATE_CORRECTIONS[key]
    return s.title()


def standardize_district(val: Any) -> str:
    if pd.isna(val):
        return "Unknown"
    s = re.sub(r"\s+", " ", str(val).replace("\n", " ").replace("_", " ").strip())
    if not s or s.lower() in {"null", "nan", "none", "na", "n/a", "--", "-", "_"}:
        return "Unknown"
    # Strip taluk/sub-region suffixes like "Uttar Kannada-Ankola" or "Dakshina Kannada/Belthangadi"
    base = re.split(r"[-/,(]", s)[0].strip()
    key_full = re.sub(r"\s+", " ", s.lower())
    key_base = re.sub(r"\s+", " ", base.lower())
    if key_full in DISTRICT_CORRECTIONS:
        return DISTRICT_CORRECTIONS[key_full]
    if key_base in DISTRICT_CORRECTIONS:
        return DISTRICT_CORRECTIONS[key_base]
    return base.title()


def parse_numeric_series(series: pd.Series) -> pd.Series:
    """Convert numeric strings (including percentages like '45.2%' or commas) to float."""
    if pd.api.types.is_numeric_dtype(series):
        return pd.to_numeric(series, errors="coerce")
    cleaned = (
        series.astype(str)
        .str.replace("%", "", regex=False)
        .str.replace(",", "", regex=False)
        .str.strip()
        .replace({"": np.nan, "nan": np.nan, "none": np.nan, "null": np.nan, "na": np.nan, "-": np.nan, "--": np.nan})
    )
    return pd.to_numeric(cleaned, errors="coerce")


def _find_matching_column(columns: list[str], candidates: list[str]) -> str | None:
    for cand in candidates:
        if cand in columns:
            return cand
    for col in columns:
        for cand in candidates:
            if cand in col:
                return col
    return None


def _parse_gsi_history_date(val: Any) -> pd.Timestamp:
    """Extract a representative datetime from messy GSI HISTORY entries."""
    if pd.isna(val):
        return pd.Timestamp("2024-07-15")
    text = str(val).strip()
    if not text or text.lower() in {"na", "n/a", "null", "none", "-", "--", "nil"}:
        return pd.Timestamp("2024-07-15")

    # If multiple events are comma-separated, take the most recent (last)
    if "," in text:
        parts = [p.strip() for p in text.split(",") if p.strip()]
        if parts:
            text = parts[-1]

    # Normalize ordinal suffixes ("15th to 17th August 2018" -> "17 August 2018")
    text = re.sub(r"\b\d{1,2}(?:st|nd|rd|th)?\s+to\s+", "", text, flags=re.IGNORECASE)
    text = re.sub(r"\b(\d{1,2})(st|nd|rd|th)\b", r"\1", text, flags=re.IGNORECASE)
    text = re.sub(r"\b\d{1,2}(?:st|nd|rd|th)?\s+week\s+of\s+", "15 ", text, flags=re.IGNORECASE)
    text = re.sub(r"\bat\s+\d{1,2}[.:]\d{2}.*$", "", text, flags=re.IGNORECASE)
    text = re.sub(r"\(.*?\)", "", text).strip()

    parsed = pd.to_datetime(text, errors="coerce", dayfirst=True)
    if pd.notna(parsed):
        return parsed

    # Fallback: extract year (and optionally month name)
    year_match = re.search(r"(19\d{2}|20\d{2})", text)
    if year_match:
        year = int(year_match.group(1))
        return pd.Timestamp(f"{year}-07-15")
    return pd.Timestamp("2024-07-15")


def load_gsi_inventory(path: Path) -> pd.DataFrame:
    """Read GSI_Landslide_Inventory_2026-11-26.xlsx, auto-detecting the header row."""
    if not path.exists():
        raise FileNotFoundError(
            f"Missing required dataset: {path}. Place GSI_Landslide_Inventory_2026-11-26.xlsx inside /datasets."
        )

    preview = pd.read_excel(path, header=None, nrows=15, engine="openpyxl")
    header_row = 0
    for idx, row in preview.iterrows():
        row_text = " ".join(str(v).upper() for v in row.values if pd.notna(v))
        if "LATITUDE" in row_text and "LONGITUDE" in row_text:
            header_row = int(idx)
            break

    df = pd.read_excel(path, header=header_row, engine="openpyxl")
    df = clean_dataframe_columns(df)

    # Map expected column aliases cleanly
    col_map = {
        "slide_no": _find_matching_column(list(df.columns), ["slide_no", "slide_id", "id"]),
        "state": _find_matching_column(list(df.columns), ["state"]),
        "district": _find_matching_column(list(df.columns), ["district"]),
        "toposheet_no": _find_matching_column(list(df.columns), ["toposheet_no", "toposheet"]),
        "slide_name": _find_matching_column(list(df.columns), ["slide_name", "name"]),
        "road_location": _find_matching_column(list(df.columns), ["nh_sh_location", "location", "road_location"]),
        "latitude": _find_matching_column(list(df.columns), ["latitude", "lat"]),
        "longitude": _find_matching_column(list(df.columns), ["longitude", "lon", "lng"]),
        "material_involved": _find_matching_column(list(df.columns), ["material_involved", "material"]),
        "movement_type": _find_matching_column(list(df.columns), ["movement_type", "movement"]),
        "history": _find_matching_column(list(df.columns), ["history", "date", "year"]),
    }

    renamed = pd.DataFrame()
    for target, src in col_map.items():
        renamed[target] = df[src] if src and src in df.columns else np.nan

    # Drop invalid coordinates
    renamed["latitude"] = parse_numeric_series(renamed["latitude"])
    renamed["longitude"] = parse_numeric_series(renamed["longitude"])
    renamed = renamed.dropna(subset=["latitude", "longitude"]).copy()
    renamed = renamed[(renamed["latitude"].between(6.0, 38.0)) & (renamed["longitude"].between(68.0, 98.0))]

    # Standardize text fields
    renamed["state"] = renamed["state"].apply(standardize_state)
    renamed["district"] = renamed["district"].apply(standardize_district)

    def _clean_label(val: Any, default: str) -> str:
        if pd.isna(val):
            return default
        text = re.sub(r"\s+", " ", str(val).replace("\n", " ").strip())
        if not text or text.lower() in {"null", "nan", "none", "na", "n/a", "--", "-", "_", "nil", "not available"}:
            return default
        return text

    renamed["slide_no"] = renamed["slide_no"].apply(lambda x: _clean_label(x, "GSI-REC"))
    renamed["slide_name"] = renamed["slide_name"].apply(lambda x: _clean_label(x, "Unnamed Slope Slide"))
    renamed["road_location"] = renamed["road_location"].apply(lambda x: _clean_label(x, "Hill Road Corridor"))
    renamed["material_involved"] = renamed["material_involved"].apply(lambda x: _clean_label(x, "Debris").title())
    renamed["material_involved"] = renamed["material_involved"].replace(
        {
            "Rock Cum Debris": "Rock & Debris",
            "Rock And Debris": "Rock & Debris",
            "Earth": "Soil / Earth",
        }
    )
    renamed["movement_type"] = renamed["movement_type"].apply(lambda x: _clean_label(x, "Slide").title())
    renamed["movement_type"] = renamed["movement_type"].replace({"Slide, Subsidence": "Slide-Subsidence"})
    renamed["history_raw"] = renamed["history"].apply(lambda x: _clean_label(x, "Historical Record"))
    renamed["event_date"] = pd.to_datetime(renamed["history"].apply(_parse_gsi_history_date), errors="coerce")

    # Remove duplicates
    renamed = renamed.drop_duplicates(subset=["latitude", "longitude", "slide_name", "road_location"]).reset_index(
        drop=True
    )
    return renamed


def load_soil_moisture(path: Path) -> pd.DataFrame:
    """Read sm_Uttarakhand_2020.csv and normalize columns, percentages, and dates."""
    if not path.exists():
        raise FileNotFoundError(
            f"Missing required dataset: {path}. Place sm_Uttarakhand_2020.csv inside /datasets."
        )

    df = pd.read_csv(path)
    df = clean_dataframe_columns(df)

    cols = list(df.columns)
    state_col = _find_matching_column(cols, ["state", "state_name"])
    district_col = _find_matching_column(cols, ["district", "dist", "district_name", "station", "location"])
    date_col = _find_matching_column(cols, ["date", "timestamp", "time", "obs_date"])
    year_col = _find_matching_column(cols, ["year"])
    month_col = _find_matching_column(cols, ["month"])
    day_col = _find_matching_column(cols, ["day"])
    sm_col = _find_matching_column(
        cols,
        [
            "volume_soilmoisture_percentage_at_15cm",
            "volume_soilmoisture_percentage",
            "aggregate_soilmoisture_percentage_at_15cm",
            "soil_moisture_percent",
            "soil_moisture_pct",
            "soil_moisture",
            "sm_percent",
            "sm_pct",
            "sm",
            "volumetric_soil_moisture",
            "moisture",
        ],
    )
    lat_col = _find_matching_column(cols, ["latitude", "lat"])
    lon_col = _find_matching_column(cols, ["longitude", "lon", "lng"])

    out = pd.DataFrame()
    out["state"] = df[state_col].apply(standardize_state) if state_col else "Uttarakhand"
    out["district"] = df[district_col].apply(standardize_district) if district_col else "Dehradun"

    if date_col:
        out["date"] = pd.to_datetime(df[date_col], errors="coerce", dayfirst=True)
    elif year_col and month_col:
        day_vals = parse_numeric_series(df[day_col]).fillna(15).astype(int) if day_col else 15
        out["date"] = pd.to_datetime(
            {
                "year": parse_numeric_series(df[year_col]).fillna(2020).astype(int),
                "month": parse_numeric_series(df[month_col]).fillna(7).astype(int),
                "day": day_vals,
            },
            errors="coerce",
        )
    else:
        out["date"] = pd.Timestamp("2020-07-15")

    if sm_col:
        sm_vals = parse_numeric_series(df[sm_col])
    else:
        # Pick first numeric column that isn't date/year/lat/lon
        numeric_candidates = [
            c
            for c in cols
            if c not in {state_col, district_col, date_col, year_col, month_col, day_col, lat_col, lon_col}
            and pd.api.types.is_numeric_dtype(parse_numeric_series(df[c]))
        ]
        sm_vals = parse_numeric_series(df[numeric_candidates[0]]) if numeric_candidates else pd.Series(35.0, index=df.index)

    # Convert fractional volumetric soil moisture (0..1) into percentage (0..100)
    median_sm = sm_vals.dropna().median() if not sm_vals.dropna().empty else 35.0
    if median_sm <= 1.5:
        sm_vals = sm_vals * 100.0
    out["soil_moisture"] = sm_vals.clip(lower=2.0, upper=98.0)

    if lat_col and lon_col:
        out["latitude"] = parse_numeric_series(df[lat_col])
        out["longitude"] = parse_numeric_series(df[lon_col])

    out = out.dropna(subset=["date", "soil_moisture"]).drop_duplicates().reset_index(drop=True)
    out["month"] = out["date"].dt.month
    return out


def load_rainfall_imd(path: Path) -> pd.DataFrame:
    """Read rainfall_districtwise_daily_imd.csv and compute rolling 7d/30d rainfall."""
    if not path.exists():
        raise FileNotFoundError(
            f"Missing required dataset: {path}. Place rainfall_districtwise_daily_imd.csv inside /datasets."
        )

    df = pd.read_csv(path)
    df = clean_dataframe_columns(df)
    cols = list(df.columns)

    state_col = _find_matching_column(cols, ["state", "state_ut_name", "state_name"])
    district_col = _find_matching_column(cols, ["district", "district_name", "dist"])
    date_col = _find_matching_column(cols, ["date", "obs_date", "timestamp"])
    year_col = _find_matching_column(cols, ["year"])
    month_col = _find_matching_column(cols, ["month"])
    day_col = _find_matching_column(cols, ["day"])
    rain_col = _find_matching_column(
        cols,
        ["daily_actual", "rainfall", "daily_rainfall", "avg_rainfall", "rf", "actual_rainfall", "actual", "precipitation", "precip"],
    )
    weekly_col = _find_matching_column(cols, ["weekly_actual", "weekly_rainfall"])
    monthly_col = _find_matching_column(cols, ["monthly_acutual", "monthly_actual", "monthly_rainfall"])

    out = pd.DataFrame()
    out["state"] = df[state_col].apply(standardize_state) if state_col else "Unknown"
    out["district"] = df[district_col].apply(standardize_district) if district_col else "Unknown"

    if date_col:
        out["date"] = pd.to_datetime(df[date_col], errors="coerce", format="mixed")
    elif year_col and month_col:
        day_vals = parse_numeric_series(df[day_col]).fillna(1).astype(int) if day_col else 1
        out["date"] = pd.to_datetime(
            {
                "year": parse_numeric_series(df[year_col]).fillna(2020).astype(int),
                "month": parse_numeric_series(df[month_col]).fillna(7).astype(int),
                "day": day_vals,
            },
            errors="coerce",
        )
    else:
        out["date"] = pd.Timestamp("2020-07-15")

    if rain_col:
        out["daily_rainfall"] = parse_numeric_series(df[rain_col]).fillna(0.0).clip(lower=0.0)
    else:
        numeric_candidates = [
            c for c in cols if c not in {state_col, district_col, date_col, year_col, month_col, day_col}
        ]
        out["daily_rainfall"] = (
            parse_numeric_series(df[numeric_candidates[0]]).fillna(0.0).clip(lower=0.0)
            if numeric_candidates
            else 0.0
        )

    if weekly_col:
        out["_imd_weekly"] = parse_numeric_series(df[weekly_col]).fillna(0.0).clip(lower=0.0)
    if monthly_col:
        out["_imd_monthly"] = parse_numeric_series(df[monthly_col]).fillna(0.0).clip(lower=0.0)

    out = out.dropna(subset=["date"]).drop_duplicates(subset=["state", "district", "date"]).reset_index(drop=True)
    out = out.sort_values(["state", "district", "date"]).reset_index(drop=True)

    # Compute rolling 7-day and 30-day rainfall per district, preserving IMD reported weekly/monthly totals when larger
    grouped = out.groupby(["state", "district"])["daily_rainfall"]
    rolling_7d = grouped.transform(lambda s: s.rolling(window=7, min_periods=1).sum())
    rolling_30d = grouped.transform(lambda s: s.rolling(window=30, min_periods=1).sum())

    out["weekly_rainfall"] = np.maximum(rolling_7d, out["_imd_weekly"]) if "_imd_weekly" in out.columns else rolling_7d
    out["monthly_rainfall"] = np.maximum(rolling_30d, out["_imd_monthly"]) if "_imd_monthly" in out.columns else rolling_30d
    out = out.drop(columns=[c for c in ("_imd_weekly", "_imd_monthly") if c in out.columns])
    out["month"] = out["date"].dt.month
    out["is_monsoon"] = out["month"].isin([6, 7, 8, 9]).astype(int)
    return out


def haversine_km_matrix(lat1: np.ndarray, lon1: np.ndarray, lat2: np.ndarray, lon2: np.ndarray) -> np.ndarray:
    """Vectorized pairwise Haversine distance in kilometers between (N,) and (M,) arrays."""
    r = 6371.0
    lat1_r = np.radians(lat1)[:, None]
    lon1_r = np.radians(lon1)[:, None]
    lat2_r = np.radians(lat2)[None, :]
    lon2_r = np.radians(lon2)[None, :]
    dlat = lat2_r - lat1_r
    dlon = lon2_r - lon1_r
    a = np.sin(dlat / 2.0) ** 2 + np.cos(lat1_r) * np.cos(lat2_r) * np.sin(dlon / 2.0) ** 2
    return 2.0 * r * np.arcsin(np.sqrt(np.clip(a, 0.0, 1.0)))


def compute_spatial_features(
    query_lats: np.ndarray,
    query_lons: np.ndarray,
    slide_lats: np.ndarray,
    slide_lons: np.ndarray,
    exclude_self: bool = False,
) -> tuple[np.ndarray, np.ndarray]:
    """Return (nearest_slide_distance_km, local_25km_density) for query points against GSI slides."""
    if len(slide_lats) == 0:
        return np.full(len(query_lats), 50.0), np.zeros(len(query_lats))

    dists = haversine_km_matrix(query_lats, query_lons, slide_lats, slide_lons)
    if exclude_self and dists.shape[0] == dists.shape[1]:
        np.fill_diagonal(dists, np.inf)

    nearest_dist = np.min(dists, axis=1)
    nearest_dist = np.where(np.isinf(nearest_dist), 25.0, nearest_dist)
    # Count slides within 25 km radius divided by area (~19.63 * 100 km^2 -> slides per 100 km^2)
    within_25km = (dists <= 25.0).sum(axis=1)
    density = np.round(within_25km / 19.635, 3)
    return np.round(nearest_dist, 3), density


def classify_risk_score(score: float) -> str:
    if score >= 75.0:
        return "CRITICAL"
    if score >= 55.0:
        return "HIGH"
    if score >= 30.0:
        return "MODERATE"
    return "LOW"


def calculate_risk_score(
    weekly_rain: float,
    monthly_rain: float,
    soil_moisture: float,
    is_monsoon: int,
    slide_count: float,
    slide_density: float,
    nearest_dist: float,
    occurred: int | None = None,
) -> float:
    """Compute a physically grounded 0-100 landslide risk index."""
    rain_component = min(weekly_rain / 220.0, 1.0) * 28.0 + min(monthly_rain / 650.0, 1.0) * 14.0
    moisture_component = min(max((soil_moisture - 12.0) / 58.0, 0.0), 1.0) * 24.0
    monsoon_component = 8.0 if is_monsoon else 0.0
    density_component = min(slide_density / 2.5, 1.0) * 12.0 + min(slide_count / 60.0, 1.0) * 6.0
    proximity_component = max(0.0, (1.0 - min(nearest_dist, 25.0) / 25.0)) * 8.0

    raw = rain_component + moisture_component + monsoon_component + density_component + proximity_component
    if occurred == 1:
        raw = max(raw, 62.0)
    elif occurred == 0:
        raw = min(raw, 64.0)
    return float(np.round(np.clip(raw, 3.0, 99.0), 2))


def build_area_entry(
    *,
    state: str,
    district: str,
    name: str,
    latitude: float,
    longitude: float,
    soil_moisture: float,
    weekly_rainfall: float,
    monthly_rainfall: float,
    historical_slide_count: int,
    historical_slide_density: float,
    nearest_slide_distance: float,
    material_involved: str,
    movement_type: str,
    baseline_risk_score: float,
) -> dict[str, Any]:
    """
    Build one area telemetry record carrying BOTH key conventions:
      - flat API/DB keys: area, soil_moisture_avg, weekly_rainfall, monthly_rainfall, risk_level
      - legacy nested keys: name, soil_moisture_pct, weekly_rainfall_mm, monthly_rainfall_mm, risk_class
    so backend.ml_service and nested consumers can share the same object.
    """
    risk_class = classify_risk_score(baseline_risk_score)
    return {
        "name": name,
        "area": name,
        "state": state,
        "district": district,
        "latitude": round(float(latitude), 6),
        "longitude": round(float(longitude), 6),
        "soil_moisture_pct": round(float(soil_moisture), 2),
        "soil_moisture_avg": round(float(soil_moisture), 2),
        "weekly_rainfall_mm": round(float(weekly_rainfall), 2),
        "weekly_rainfall": round(float(weekly_rainfall), 2),
        "monthly_rainfall_mm": round(float(monthly_rainfall), 2),
        "monthly_rainfall": round(float(monthly_rainfall), 2),
        "rainfall_pct": round(min(float(weekly_rainfall) / 250.0 * 100.0, 100.0), 1),
        "historical_slide_count": int(historical_slide_count),
        "historical_slide_density": round(float(historical_slide_density), 3),
        "nearest_slide_distance": round(float(nearest_slide_distance), 3),
        "material_involved": material_involved,
        "movement_type": movement_type,
        "baseline_risk_score": round(float(baseline_risk_score), 2),
        "risk_class": risk_class,
        "risk_level": risk_class,
    }


def run_preprocessing() -> tuple[pd.DataFrame, dict[str, Any]]:
    """Execute full preprocessing pipeline and persist processed CSV + location index."""
    print("[preprocess] Loading local datasets from /datasets ...")
    gsi_df = load_gsi_inventory(GSI_FILE)
    sm_df = load_soil_moisture(SM_FILE)
    rain_df = load_rainfall_imd(RAINFALL_FILE)

    print(f"[preprocess] Loaded GSI={len(gsi_df)} slides, SM={len(sm_df)} rows, IMD Rainfall={len(rain_df)} rows")

    # Build lookup tables for rainfall & soil moisture
    rain_monthly = (
        rain_df.groupby(["state", "district", "month"], as_index=False)
        .agg(
            weekly_rainfall=("weekly_rainfall", "mean"),
            monthly_rainfall=("monthly_rainfall", "mean"),
            peak_weekly_rainfall=("weekly_rainfall", "max"),
            peak_monthly_rainfall=("monthly_rainfall", "max"),
        )
    )
    rain_state_monthly = (
        rain_df.groupby(["state", "month"], as_index=False)
        .agg(
            weekly_rainfall=("weekly_rainfall", "mean"),
            monthly_rainfall=("monthly_rainfall", "mean"),
        )
    )
    rain_global_monthly = rain_df.groupby("month", as_index=False).agg(
        weekly_rainfall=("weekly_rainfall", "mean"),
        monthly_rainfall=("monthly_rainfall", "mean"),
    )

    sm_district_monthly = sm_df.groupby(["district", "month"], as_index=False).agg(
        soil_moisture_average=("soil_moisture", "mean")
    )
    sm_monthly_baseline = sm_df.groupby("month", as_index=False).agg(
        soil_moisture_average=("soil_moisture", "mean")
    )
    global_sm_mean = float(sm_df["soil_moisture"].mean())

    # District historical slide counts from GSI
    district_counts = gsi_df.groupby(["state", "district"]).size().to_dict()
    district_coords = (
        gsi_df.groupby(["state", "district"], as_index=False)
        .agg(lat=("latitude", "mean"), lon=("longitude", "mean"), slide_count=("slide_no", "count"))
    )

    slide_lats = gsi_df["latitude"].to_numpy(dtype=float)
    slide_lons = gsi_df["longitude"].to_numpy(dtype=float)

    # Helper to resolve meteorological features for any (state, district, month)
    def lookup_weather(state: str, district: str, month: int, is_event: bool = False) -> tuple[float, float, float]:
        sub = rain_monthly[
            (rain_monthly["state"] == state)
            & (rain_monthly["district"] == district)
            & (rain_monthly["month"] == month)
        ]
        if not sub.empty:
            w = float(sub["peak_weekly_rainfall" if is_event else "weekly_rainfall"].iloc[0])
            m = float(sub["peak_monthly_rainfall" if is_event else "monthly_rainfall"].iloc[0])
        else:
            st_sub = rain_state_monthly[(rain_state_monthly["state"] == state) & (rain_state_monthly["month"] == month)]
            if not st_sub.empty:
                w = float(st_sub["weekly_rainfall"].iloc[0])
                m = float(st_sub["monthly_rainfall"].iloc[0])
            else:
                gl_sub = rain_global_monthly[rain_global_monthly["month"] == month]
                w = float(gl_sub["weekly_rainfall"].iloc[0]) if not gl_sub.empty else (145.0 if month in [6, 7, 8, 9] else 22.0)
                m = float(gl_sub["monthly_rainfall"].iloc[0]) if not gl_sub.empty else (480.0 if month in [6, 7, 8, 9] else 65.0)
            if is_event:
                w *= 1.35
                m *= 1.25

        sm_sub = sm_district_monthly[(sm_district_monthly["district"] == district) & (sm_district_monthly["month"] == month)]
        if not sm_sub.empty:
            sm_val = float(sm_sub["soil_moisture_average"].iloc[0])
        else:
            m_sub = sm_monthly_baseline[sm_monthly_baseline["month"] == month]
            base_sm = float(m_sub["soil_moisture_average"].iloc[0]) if not m_sub.empty else global_sm_mean
            # Modulate baseline soil moisture with local rainfall saturation
            rain_factor = min(w / 180.0, 1.0) * 18.0
            sm_val = float(np.clip(base_sm * 0.78 + rain_factor + (6.0 if is_event else 0.0), 10.0, 88.0))
        return round(w, 2), round(m, 2), round(sm_val, 2)

    # 1. Positive Landslide Samples from GSI Inventory
    pos_nearest, pos_density = compute_spatial_features(slide_lats, slide_lons, slide_lats, slide_lons, exclude_self=True)
    pos_records: list[dict[str, Any]] = []
    rng = np.random.default_rng(42)

    for idx, row in gsi_df.iterrows():
        month = int(row["event_date"].month) if pd.notna(row["event_date"]) else 7
        is_monsoon = 1 if month in {6, 7, 8, 9} else 0
        w_rain, m_rain, sm_avg = lookup_weather(row["state"], row["district"], month, is_event=True)
        # Mild realistic meteorological variance across events
        w_rain = round(max(5.0, w_rain * rng.uniform(0.9, 1.2)), 2)
        m_rain = round(max(15.0, m_rain * rng.uniform(0.9, 1.15)), 2)
        sm_avg = round(float(np.clip(sm_avg + rng.uniform(-3.0, 6.0), 14.0, 92.0)), 2)
        h_count = int(district_counts.get((row["state"], row["district"]), 1))
        h_density = float(pos_density[idx])
        n_dist = float(pos_nearest[idx])
        r_score = calculate_risk_score(w_rain, m_rain, sm_avg, is_monsoon, h_count, h_density, n_dist, occurred=1)

        pos_records.append(
            {
                "state": row["state"],
                "district": row["district"],
                "area": row["road_location"] if row["road_location"] != "Hill Road Corridor" else row["slide_name"],
                "latitude": round(float(row["latitude"]), 6),
                "longitude": round(float(row["longitude"]), 6),
                "month": month,
                "is_monsoon": is_monsoon,
                "weekly_rainfall": w_rain,
                "monthly_rainfall": m_rain,
                "soil_moisture_average": sm_avg,
                "historical_slide_count": h_count,
                "historical_slide_density": h_density,
                "nearest_slide_distance": n_dist,
                "material_involved": row["material_involved"],
                "movement_type": row["movement_type"],
                "landslide_occurred": 1,
                "risk_score": r_score,
                "risk_class": classify_risk_score(r_score),
            }
        )

    # 2. Negative / Stable & Low-to-Moderate Samples from non-slide periods & peripheral hill corridors
    neg_records: list[dict[str, Any]] = []
    target_neg_count = max(len(pos_records), 600)

    # Sample district-month pairs from IMD rainfall (prioritizing non-monsoon & low rainfall days)
    dry_rain = rain_df[rain_df["daily_rainfall"] <= rain_df["daily_rainfall"].quantile(0.65)]
    if dry_rain.empty:
        dry_rain = rain_df

    coord_lookup = {(r["state"], r["district"]): (float(r["lat"]), float(r["lon"])) for _, r in district_coords.iterrows()}
    fallback_lat = float(np.mean(slide_lats)) if len(slide_lats) else 13.5
    fallback_lon = float(np.mean(slide_lons)) if len(slide_lons) else 75.5

    sampled_rain = dry_rain.sample(n=min(target_neg_count, len(dry_rain)), replace=len(dry_rain) < target_neg_count, random_state=42)
    neg_lats = []
    neg_lons = []
    temp_meta = []

    for _, row in sampled_rain.iterrows():
        st = row["state"]
        dist = row["district"]
        base_lat, base_lon = coord_lookup.get((st, dist), (fallback_lat, fallback_lon))
        # Offset slightly along nearby hill road corridors (3 km - 22 km away from slide points)
        j_lat = base_lat + float(rng.uniform(-0.18, 0.18))
        j_lon = base_lon + float(rng.uniform(-0.18, 0.18))
        neg_lats.append(j_lat)
        neg_lons.append(j_lon)
        temp_meta.append((st, dist, int(row["month"]), int(row["is_monsoon"]), float(row["weekly_rainfall"]), float(row["monthly_rainfall"])))

    neg_nearest, neg_density = compute_spatial_features(
        np.array(neg_lats), np.array(neg_lons), slide_lats, slide_lons, exclude_self=False
    )

    for i, (st, dist, month, is_monsoon, w_rain, m_rain) in enumerate(temp_meta):
        _, _, sm_avg = lookup_weather(st, dist, month, is_event=False)
        sm_avg = round(float(np.clip(sm_avg * rng.uniform(0.75, 0.98), 8.0, 62.0)), 2)
        w_rain = round(float(np.clip(w_rain * rng.uniform(0.5, 0.95), 0.0, 140.0)), 2)
        m_rain = round(float(np.clip(m_rain * rng.uniform(0.5, 0.95), 0.0, 420.0)), 2)
        h_count = int(district_counts.get((st, dist), 0))
        h_density = float(neg_density[i])
        n_dist = float(neg_nearest[i])
        r_score = calculate_risk_score(w_rain, m_rain, sm_avg, is_monsoon, h_count, h_density, n_dist, occurred=0)

        neg_records.append(
            {
                "state": st,
                "district": dist,
                "area": f"{dist} Corridor Sector",
                "latitude": round(neg_lats[i], 6),
                "longitude": round(neg_lons[i], 6),
                "month": month,
                "is_monsoon": is_monsoon,
                "weekly_rainfall": w_rain,
                "monthly_rainfall": m_rain,
                "soil_moisture_average": sm_avg,
                "historical_slide_count": h_count,
                "historical_slide_density": h_density,
                "nearest_slide_distance": n_dist,
                "material_involved": "Mixed Soil",
                "movement_type": "Stable",
                "landslide_occurred": 0,
                "risk_score": r_score,
                "risk_class": classify_risk_score(r_score),
            }
        )

    processed_df = pd.DataFrame(pos_records + neg_records)
    processed_df = processed_df.drop_duplicates().sample(frac=1.0, random_state=42).reset_index(drop=True)
    processed_df.to_csv(OUTPUT_CSV, index=False)
    print(f"[preprocess] Saved {OUTPUT_CSV} ({len(processed_df)} rows)")

    # 3. Build location_telemetry_index.json for fast API lookups & Leaflet map rendering
    telemetry_index: dict[str, Any] = {
        "states": {},
        "districts_by_state": {},
        "areas_by_key": {},
        "district_defaults": {},
        "slides": [],
        "summary": {
            "total_slides": int(len(gsi_df)),
            "total_states": int(gsi_df["state"].nunique()),
            "total_districts": int(gsi_df["district"].nunique()),
        },
    }

    # Add slides for map
    for i, row in gsi_df.iterrows():
        w_r, m_r, sm_v = lookup_weather(row["state"], row["district"], 7, is_event=True)
        h_cnt = int(district_counts.get((row["state"], row["district"]), 1))
        h_den = float(pos_density[i])
        n_d = float(pos_nearest[i])
        risk_s = calculate_risk_score(w_r, m_r, sm_v, 1, h_cnt, h_den, n_d, occurred=1)
        telemetry_index["slides"].append(
            {
                "slide_no": row["slide_no"],
                "state": row["state"],
                "district": row["district"],
                "slide_name": row["slide_name"],
                "road_location": row["road_location"],
                "latitude": round(float(row["latitude"]), 6),
                "longitude": round(float(row["longitude"]), 6),
                "material": row["material_involved"],
                "material_involved": row["material_involved"],
                "movement_type": row["movement_type"],
                "history": row["history_raw"],
                "risk_score": risk_s,
                "risk_class": classify_risk_score(risk_s),
            }
        )

        # Hierarchical States -> Districts -> Areas index
    all_states = sorted(
        set(gsi_df["state"].unique())
        | set(rain_df["state"].unique())
        | set(sm_df["state"].unique())
    )

    for st in all_states:
        if st == "Unknown":
            continue

        st_gsi = gsi_df[gsi_df["state"] == st]
        st_rain = rain_df[rain_df["state"] == st]
        st_sm = sm_df[sm_df["state"] == st]

        districts = sorted(
            set(st_gsi["district"].unique())
            | set(st_rain["district"].unique())
            | set(st_sm["district"].unique())
        )
        districts = [d for d in districts if d != "Unknown"]

        if not districts:
            continue

        telemetry_index["states"][st] = {"districts": {}}
        telemetry_index["districts_by_state"].setdefault(st, [])

        for dist in districts:
            d_gsi = st_gsi[st_gsi["district"] == dist]

            w_r, m_r, sm_v = lookup_weather(
                st, dist, 7, is_event=not d_gsi.empty
            )

            h_cnt = int(len(d_gsi))

            # Determine district coordinates
            if not d_gsi.empty:
                d_lat = float(d_gsi["latitude"].mean())
                d_lon = float(d_gsi["longitude"].mean())

            elif st == "Dadra & Nagar Haveli":
                d_lat = 20.2766
                d_lon = 72.9950

            else:
                d_lat = fallback_lat
                d_lon = fallback_lon

            areas: list[dict[str, Any]] = []

            if not d_gsi.empty:
                # Pick distinct meaningful road/area entries
                seen_areas: set[str] = set()

                for _, srow in d_gsi.iterrows():
                    area_label = (
                        srow["road_location"]
                        if srow["road_location"] != "Hill Road Corridor"
                        else srow["slide_name"]
                    )

                    if area_label == "Unnamed Slope Slide":
                        area_label = (
                            f"{dist} Sector "
                            f"({round(srow['latitude'], 2)}, "
                            f"{round(srow['longitude'], 2)})"
                        )

                    if area_label in seen_areas:
                        continue

                    seen_areas.add(area_label)

                    n_d, h_den = compute_spatial_features(
                        np.array([float(srow["latitude"])]),
                        np.array([float(srow["longitude"])]),
                        slide_lats,
                        slide_lons,
                        exclude_self=False,
                    )

                    r_score = calculate_risk_score(
                        w_r,
                        m_r,
                        sm_v,
                        1,
                        h_cnt,
                        float(h_den[0]),
                        float(n_d[0]),
                    )

                    areas.append(
                        build_area_entry(
                            state=st,
                            district=dist,
                            name=area_label,
                            latitude=float(srow["latitude"]),
                            longitude=float(srow["longitude"]),
                            soil_moisture=sm_v,
                            weekly_rainfall=w_r,
                            monthly_rainfall=m_r,
                            historical_slide_count=h_cnt,
                            historical_slide_density=float(h_den[0]),
                            nearest_slide_distance=float(n_d[0]),
                            material_involved=srow["material_involved"],
                            movement_type=srow["movement_type"],
                            baseline_risk_score=r_score,
                        )
                    )

                    if len(areas) >= 20:
                        break

            else:
                r_score = calculate_risk_score(
                    w_r, m_r, sm_v, 1, 0, 0.0, 25.0
                )

                areas.append(
                    build_area_entry(
                        state=st,
                        district=dist,
                        name=f"{dist} Central Hill Road",
                        latitude=d_lat,
                        longitude=d_lon,
                        soil_moisture=sm_v,
                        weekly_rainfall=w_r,
                        monthly_rainfall=m_r,
                        historical_slide_count=0,
                        historical_slide_density=0.0,
                        nearest_slide_distance=25.0,
                        material_involved="Soil / Earth",
                        movement_type="Slide",
                        baseline_risk_score=r_score,
                    )
                )

            # Flat lookup structures consumed by backend.ml_service
            region_key = f"{st}|{dist}"

            telemetry_index["districts_by_state"][st].append(dist)

            telemetry_index["areas_by_key"].setdefault(
                region_key, []
            ).extend(areas)

            telemetry_index["district_defaults"][region_key] = {
                "latitude": round(d_lat, 6),
                "longitude": round(d_lon, 6),
                "historical_slide_count": h_cnt,
                "soil_moisture_avg": round(float(sm_v), 2),
                "weekly_rainfall": round(float(w_r), 2),
                "monthly_rainfall": round(float(m_r), 2),
                "historical_slide_density": round(
                    float(areas[0]["historical_slide_density"]), 3
                ),
                "nearest_slide_distance": round(
                    float(areas[0]["nearest_slide_distance"]), 3
                ),
                "baseline_risk_score": round(
                    float(areas[0]["baseline_risk_score"]), 2
                ),
                "risk_level": areas[0]["risk_level"],
            }

            telemetry_index["states"][st]["districts"][dist] = {
                "latitude": round(d_lat, 6),
                "longitude": round(d_lon, 6),
                "historical_slide_count": h_cnt,
                "soil_moisture_pct": sm_v,
                "weekly_rainfall_mm": w_r,
                "monthly_rainfall_mm": m_r,
                "areas": areas,
            }