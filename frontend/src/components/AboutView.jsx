import React from 'react';
import { Cpu, Database, Layers, MapPinned, ShieldAlert } from 'lucide-react';

export default function AboutView() {
  const pillars = [
    {
      icon: Database,
      title: 'Multi-Source Local Datasets',
      desc: 'Fuses GSI National Landslide Inventory coordinates, IMD district-wise daily rainfall records, and Uttarakhand high-resolution soil moisture telemetry.',
    },
    {
      icon: Cpu,
      title: 'Dual Ensemble AI Models',
      desc: 'Combines XGBoost Classifier and Random Forest Classifier pipelines with ColumnTransformer (StandardScaler + OneHotEncoder) and signed factor explanations.',
    },
    {
      icon: MapPinned,
      title: 'Safe Hill Road Routing',
      desc: 'Evaluates spatial corridors against historical slide scars and citizen road-crack reports to separate Safe Bypass Corridors (Green) from Risky Paths (Red Dashed).',
    },
    {
      icon: ShieldAlert,
      title: 'Threshold-Driven Early Warnings',
      desc: 'Automatically triggers Twilio SMS and SMTP Email warnings (with database-logged simulation fallback) whenever blended risk reaches or exceeds 70%.',
    },
  ];

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div className="bg-white rounded-2xl shadow-card border border-slate-100 p-6">
        <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-700">
          <Layers className="w-4 h-4" />
          <span>System Architecture</span>
        </div>
        <h2 className="text-2xl font-extrabold text-slate-900 mt-1">
          About Jeeva Surakshee
        </h2>
        <p className="text-sm text-slate-600 mt-2 max-w-3xl leading-relaxed">
          <strong>Jeeva Surakshee</strong> is an end-to-end AI Landslide Detection, Hill Road
          Routing, and Early Warning platform built with React, Vite, TailwindCSS, Leaflet, Chart.js,
          FastAPI, SQLAlchemy, SQLite, Scikit-Learn, and XGBoost.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6">
          {pillars.map((p) => {
            const Icon = p.icon;
            return (
              <div
                key={p.title}
                className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-start gap-3.5"
              >
                <div className="w-10 h-10 rounded-xl bg-[#0B3D2E] text-emerald-300 flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">{p.title}</h3>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">{p.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
