import React, { useEffect, useState } from 'react';
import { BarChart3, Cpu, SlidersHorizontal } from 'lucide-react';
import { riskApi } from '../api/client.js';
import { RiskExplainabilityCard } from './DashboardPanels.jsx';

export default function RiskAnalysisView({ prediction, modelMetrics, onPredictionUpdate }) {
  const [soilMoisture, setSoilMoisture] = useState(
    Math.round(prediction?.soil_moisture_pct ?? 50)
  );
  const [weeklyRain, setWeeklyRain] = useState(
    Math.round(prediction?.weekly_rainfall_mm ?? 50)
  );
  const [monthlyRain, setMonthlyRain] = useState(
    Math.round(prediction?.monthly_rainfall_mm ?? 180)
  );
  const [month, setMonth] = useState(new Date().getMonth() + 1);
  const [simResult, setSimResult] = useState(null);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!prediction) return;
    setSoilMoisture(Math.round(prediction.soil_moisture_pct ?? 50));
    setWeeklyRain(Math.round(prediction.weekly_rainfall_mm ?? 50));
    setMonthlyRain(Math.round(prediction.monthly_rainfall_mm ?? 180));
    setSimResult(null);
  }, [prediction?.state, prediction?.district, prediction?.area]);

  const activePred = simResult || prediction;
  const xgbMetrics = modelMetrics?.xgboost || {};
  const rfMetrics = modelMetrics?.random_forest || {};

  const handleSimulate = async (e) => {
    e.preventDefault();
    setRunning(true);
    try {
      const res = await riskApi.predict({
        state: prediction?.state,
        district: prediction?.district,
        area: prediction?.area,
        lat: prediction?.latitude,
        lon: prediction?.longitude,
        month,
        soil_moisture: soilMoisture,
        weekly_rainfall: weeklyRain,
        monthly_rainfall: monthlyRain,
        trigger_alerts: false,
      });
      setSimResult(res);
      if (onPredictionUpdate) onPredictionUpdate(res);
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Scenario Simulator */}
        <div className="lg:col-span-5 bg-white rounded-2xl shadow-card border border-slate-100 p-5 space-y-4">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-5 h-5 text-emerald-700" />
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                What-If Hydrological Risk Simulator
              </h2>
              <p className="text-xs text-slate-500">
                Test XGBoost + Random Forest response for {prediction?.area || 'selected corridor'}
              </p>
            </div>
          </div>

          <form onSubmit={handleSimulate} className="space-y-4">
            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Soil Moisture Saturation (%)</span>
                <span className="text-emerald-700">{soilMoisture}%</span>
              </div>
              <input
                type="range"
                min="5"
                max="98"
                value={soilMoisture}
                onChange={(e) => setSoilMoisture(Number(e.target.value))}
                className="w-full accent-[#0B3D2E]"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Weekly Cumulative Rainfall (mm)</span>
                <span className="text-emerald-700">{weeklyRain} mm</span>
              </div>
              <input
                type="range"
                min="0"
                max="450"
                step="5"
                value={weeklyRain}
                onChange={(e) => setWeeklyRain(Number(e.target.value))}
                className="w-full accent-[#0B3D2E]"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Monthly Cumulative Rainfall (mm)</span>
                <span className="text-emerald-700">{monthlyRain} mm</span>
              </div>
              <input
                type="range"
                min="0"
                max="1200"
                step="10"
                value={monthlyRain}
                onChange={(e) => setMonthlyRain(Number(e.target.value))}
                className="w-full accent-[#0B3D2E]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Observation Month (Monsoon = Jun–Sep)
              </label>
              <select
                value={month}
                onChange={(e) => setMonth(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-slate-50"
              >
                {[
                  'January',
                  'February',
                  'March',
                  'April',
                  'May',
                  'June (Monsoon)',
                  'July (Peak Monsoon)',
                  'August (Peak Monsoon)',
                  'September (Monsoon)',
                  'October',
                  'November',
                  'December',
                ].map((label, i) => (
                  <option key={label} value={i + 1}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              disabled={running}
              className="w-full bg-[#0B3D2E] hover:bg-[#0F5132] text-white font-semibold text-sm py-2.5 rounded-xl shadow transition disabled:opacity-60"
            >
              {running ? 'Running Dual-Model Inference...' : 'Run Ensemble Prediction'}
            </button>
          </form>
        </div>

        {/* Live Prediction Output */}
        <div className="lg:col-span-7">
          <RiskExplainabilityCard prediction={activePred} />
        </div>
      </div>

      {/* Trained Model Evaluation Benchmarks */}
      <div className="bg-white rounded-2xl shadow-card border border-slate-100 p-5">
        <div className="flex items-center gap-2 mb-4">
          <Cpu className="w-5 h-5 text-emerald-700" />
          <div>
            <h3 className="text-base font-extrabold text-slate-900">
              Trained Model Performance Metrics
            </h3>
            <p className="text-xs text-slate-500">
              Evaluated on stratified test split of processed_landslide_dataset.csv
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {[
            { name: 'XGBoost Classifier', data: xgbMetrics, accent: 'border-emerald-200 bg-emerald-50/40' },
            { name: 'Random Forest Classifier', data: rfMetrics, accent: 'border-sky-200 bg-sky-50/40' },
          ].map((m) => (
            <div key={m.name} className={`rounded-2xl border p-4 ${m.accent}`}>
              <div className="flex items-center justify-between mb-3">
                <span className="font-bold text-slate-900 text-sm">{m.name}</span>
                <BarChart3 className="w-4 h-4 text-slate-600" />
              </div>

              <div className="grid grid-cols-5 gap-2 text-center mb-3">
                {[
                  { label: 'Accuracy', val: m.data.accuracy },
                  { label: 'Precision', val: m.data.precision },
                  { label: 'Recall', val: m.data.recall },
                  { label: 'F1', val: m.data.f1_score },
                  { label: 'ROC AUC', val: m.data.roc_auc },
                ].map((metric) => (
                  <div key={metric.label} className="bg-white rounded-xl p-2 border border-slate-100">
                    <div className="text-[10px] text-slate-500">{metric.label}</div>
                    <div className="text-xs font-extrabold text-slate-900 mt-0.5">
                      {metric.val !== undefined ? `${(Number(metric.val) * 100).toFixed(1)}%` : '--'}
                    </div>
                  </div>
                ))}
              </div>

              {Array.isArray(m.data.confusion_matrix) && m.data.confusion_matrix.length === 2 && (
                <div className="text-[11px] text-slate-600 bg-white rounded-xl p-2.5 border border-slate-100">
                  <span className="font-semibold text-slate-800">Confusion Matrix: </span>
                  TN={m.data.confusion_matrix[0][0]}, FP={m.data.confusion_matrix[0][1]}, FN=
                  {m.data.confusion_matrix[1][0]}, TP={m.data.confusion_matrix[1][1]}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
