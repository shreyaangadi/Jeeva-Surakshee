"""
Jeeva Surakshee - Machine Learning Training Pipeline
====================================================

Trains two ensemble classifiers on processed_landslide_dataset.csv:
  1. XGBoost Classifier
  2. Random Forest Classifier

Uses scikit-learn ColumnTransformer with StandardScaler and OneHotEncoder.
Persists:
  - models/xgboost_model.joblib
  - models/random_forest_model.joblib
  - models/model_metrics.json
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import (
    accuracy_score,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from xgboost import XGBClassifier

BASE_DIR = Path(__file__).resolve().parent.parent
DATASETS_DIR = BASE_DIR / "datasets"
MODELS_DIR = BASE_DIR / "models"

PROCESSED_CSV = DATASETS_DIR / "processed_landslide_dataset.csv"
XGB_MODEL_PATH = MODELS_DIR / "xgboost_model.joblib"
RF_MODEL_PATH = MODELS_DIR / "random_forest_model.joblib"
METRICS_PATH = MODELS_DIR / "model_metrics.json"

NUMERIC_FEATURES = [
    "latitude",
    "longitude",
    "month",
    "is_monsoon",
    "weekly_rainfall",
    "monthly_rainfall",
    "soil_moisture_average",
    "historical_slide_count",
    "historical_slide_density",
    "nearest_slide_distance",
]

CATEGORICAL_FEATURES = [
    "state",
    "district",
    "material_involved",
    "movement_type",
]


def _build_preprocessor() -> ColumnTransformer:
    return ColumnTransformer(
        transformers=[
            ("num", StandardScaler(), NUMERIC_FEATURES),
            ("cat", OneHotEncoder(handle_unknown="ignore", sparse_output=False), CATEGORICAL_FEATURES),
        ],
        remainder="drop",
    )


def _evaluate_predictions(y_true: np.ndarray, y_pred: np.ndarray, y_prob: np.ndarray) -> dict[str, Any]:
    cm = confusion_matrix(y_true, y_pred).tolist()
    try:
        auc = float(roc_auc_score(y_true, y_prob))
    except ValueError:
        auc = 0.5
    return {
        "accuracy": round(float(accuracy_score(y_true, y_pred)), 4),
        "precision": round(float(precision_score(y_true, y_pred, zero_division=0)), 4),
        "recall": round(float(recall_score(y_true, y_pred, zero_division=0)), 4),
        "f1_score": round(float(f1_score(y_true, y_pred, zero_division=0)), 4),
        "roc_auc": round(auc, 4),
        "confusion_matrix": cm,
    }


def train_and_save_models() -> dict[str, Any]:
    if not PROCESSED_CSV.exists():
        from ml.preprocess import run_preprocessing

        run_preprocessing()

    MODELS_DIR.mkdir(parents=True, exist_ok=True)
    df = pd.read_csv(PROCESSED_CSV)

    # Ensure required columns exist and have clean types
    for col in NUMERIC_FEATURES:
        df[col] = pd.to_numeric(df[col], errors="coerce").fillna(0.0)
    for col in CATEGORICAL_FEATURES:
        df[col] = df[col].fillna("Unknown").astype(str)

    X = df[NUMERIC_FEATURES + CATEGORICAL_FEATURES]
    y = df["landslide_occurred"].astype(int).to_numpy()

    X_train, X_test, y_train, y_test = train_test_split(
        X,
        y,
        test_size=0.2,
        random_state=42,
        stratify=y if len(np.unique(y)) > 1 else None,
    )

    pos_count = max(int((y_train == 1).sum()), 1)
    neg_count = max(int((y_train == 0).sum()), 1)
    scale_pos_weight = neg_count / pos_count

    xgb_pipeline = Pipeline(
        steps=[
            ("preprocessor", _build_preprocessor()),
            (
                "classifier",
                XGBClassifier(
                    n_estimators=220,
                    max_depth=5,
                    learning_rate=0.07,
                    subsample=0.85,
                    colsample_bytree=0.85,
                    scale_pos_weight=scale_pos_weight,
                    eval_metric="logloss",
                    random_state=42,
                    n_jobs=1,
                ),
            ),
        ]
    )

    rf_pipeline = Pipeline(
        steps=[
            ("preprocessor", _build_preprocessor()),
            (
                "classifier",
                RandomForestClassifier(
                    n_estimators=250,
                    max_depth=12,
                    min_samples_split=4,
                    min_samples_leaf=2,
                    class_weight="balanced",
                    random_state=42,
                    n_jobs=1,
                ),
            ),
        ]
    )

    print("[train_models] Training XGBoost Classifier...")
    xgb_pipeline.fit(X_train, y_train)

    print("[train_models] Training Random Forest Classifier...")
    rf_pipeline.fit(X_train, y_train)

    xgb_prob = xgb_pipeline.predict_proba(X_test)[:, 1]
    xgb_pred = (xgb_prob >= 0.5).astype(int)

    rf_prob = rf_pipeline.predict_proba(X_test)[:, 1]
    rf_pred = (rf_prob >= 0.5).astype(int)

    blended_prob = 0.55 * xgb_prob + 0.45 * rf_prob
    blended_pred = (blended_prob >= 0.5).astype(int)

    # Extract top feature importances from XGBoost
    feature_names = list(xgb_pipeline.named_steps["preprocessor"].get_feature_names_out())
    xgb_importances = xgb_pipeline.named_steps["classifier"].feature_importances_
    top_features = sorted(
        [
            {"feature": name.replace("num__", "").replace("cat__", ""), "importance": round(float(imp), 4)}
            for name, imp in zip(feature_names, xgb_importances)
        ],
        key=lambda x: x["importance"],
        reverse=True,
    )[:12]

    metrics_payload = {
        "dataset_rows": int(len(df)),
        "train_rows": int(len(X_train)),
        "test_rows": int(len(X_test)),
        "positive_rate": round(float(y.mean()), 4),
        "xgboost": _evaluate_predictions(y_test, xgb_pred, xgb_prob),
        "random_forest": _evaluate_predictions(y_test, rf_pred, rf_prob),
        "ensemble_blended": _evaluate_predictions(y_test, blended_pred, blended_prob),
        "top_features": top_features,
    }

    joblib.dump(xgb_pipeline, XGB_MODEL_PATH)
    joblib.dump(rf_pipeline, RF_MODEL_PATH)
    with open(METRICS_PATH, "w", encoding="utf-8") as f:
        json.dump(metrics_payload, f, indent=2)

    print(f"[train_models] Saved {XGB_MODEL_PATH}")
    print(f"[train_models] Saved {RF_MODEL_PATH}")
    print(f"[train_models] Saved {METRICS_PATH}")
    print(json.dumps(metrics_payload, indent=2))
    return metrics_payload


if __name__ == "__main__":
    train_and_save_models()
