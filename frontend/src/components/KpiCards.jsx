import React from 'react';
import { Activity, CloudRain, Droplets, History, TrendingUp } from 'lucide-react';

const BADGE_CLASSES = {
  LOW: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  MODERATE: 'bg-amber-50 text-amber-700 border-amber-200',
  HIGH: 'bg-orange-50 text-orange-700 border-orange-200',
  CRITICAL: 'bg-red-50 text-red-700 border-red-200',
};

export default function KpiCards({ prediction, loading, booting, backendError }) {
  const unavailableLabel = booting
    ? 'Loading...'
    : backendError
    ? 'Offline'
    : 'N/A';
  const subFallback = booting
    ? 'Fetching live API telemetry...'
    : backendError
    ? 'Start backend on port 8000'
    : 'Select an area above';

  const riskPct = prediction ? `${prediction.final_risk.toFixed(1)}%` : unavailableLabel;
  const riskLevel = prediction?.risk_level || (backendError ? 'OFFLINE' : 'READY');
  const soilPct = prediction ? `${prediction.soil_moisture_pct.toFixed(1)}%` : unavailableLabel;
  const rainPct = prediction ? `${prediction.rainfall_pct.toFixed(1)}%` : unavailableLabel;
  const weeklyRain = prediction ? `${prediction.weekly_rainfall_mm.toFixed(1)} mm` : subFallback;
  const histCount = prediction ? String(prediction.historical_slide_count) : unavailableLabel;
  const nearestDist = prediction
    ? `Nearest GSI scar: ${prediction.nearest_slide_distance_km.toFixed(1)} km`
    : subFallback;

  const cards = [
    {
      title: 'Landslide Risk %',
      value: riskPct,
      badge: prediction ? riskLevel : null,
      badgeClass: BADGE_CLASSES[riskLevel] || BADGE_CLASSES.LOW,
      subtext: prediction
        ? `XGB ${prediction.xgboost_risk.toFixed(1)}% • RF ${prediction.random_forest_risk.toFixed(1)}%`
        : subFallback,
      icon: Activity,
      iconBg: 'bg-emerald-50 text-emerald-700',
    },
    {
      title: 'Soil Moisture %',
      value: soilPct,
      subtext: prediction
        ? prediction.is_monsoon
          ? 'Monsoon saturation index'
          : 'Hill strata saturation'
        : subFallback,
      icon: Droplets,
      iconBg: 'bg-sky-50 text-sky-700',
    },
    {
      title: 'Rainfall %',
      value: rainPct,
      subtext: prediction ? `${weeklyRain} over 7-day window` : subFallback,
      icon: CloudRain,
      iconBg: 'bg-indigo-50 text-indigo-700',
    },
    {
      title: 'Historical Landslide Count',
      value: histCount,
      subtext: nearestDist,
      icon: History,
      iconBg: 'bg-amber-50 text-amber-700',
    },
  ];

  return (
    <section className="max-w-[1440px] mx-auto px-4 sm:px-6 -mt-8 sm:-mt-10 relative z-10">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.title}
              className={`bg-white rounded-2xl p-4 sm:p-5 shadow-card border border-slate-100 flex items-center gap-4 transition ${
                loading || booting ? 'animate-pulse' : ''
              }`}
            >
              <div
                className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${card.iconBg}`}
              >
                <Icon className="w-6 h-6" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-medium text-slate-500 truncate">{card.title}</p>
                  {card.badge && (
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${card.badgeClass}`}
                    >
                      {card.badge}
                    </span>
                  )}
                </div>
                <div className="flex items-baseline gap-2 mt-0.5">
                  <span className="text-2xl font-extrabold text-slate-900">{card.value}</span>
                  {prediction && <TrendingUp className="w-3.5 h-3.5 text-emerald-600 shrink-0" />}
                </div>
                <p className="text-[11px] text-slate-500 truncate mt-0.5">{card.subtext}</p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
