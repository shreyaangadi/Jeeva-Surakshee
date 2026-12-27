import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Title,
  Tooltip,
} from 'chart.js';
import { Bar, Line } from 'react-chartjs-2';
import {
  AlertCircle,
  BellRing,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Radio,
  Satellite,
  ShieldAlert,
} from 'lucide-react';
import { resolveAssetUrl } from '../api/client.js';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

const LEVEL_STYLES = {
  LOW: { badge: 'bg-emerald-100 text-emerald-800 border-emerald-300', dot: 'bg-emerald-500' },
  MODERATE: { badge: 'bg-yellow-100 text-yellow-800 border-yellow-300', dot: 'bg-yellow-500' },
  HIGH: { badge: 'bg-orange-100 text-orange-800 border-orange-300', dot: 'bg-orange-500' },
  CRITICAL: { badge: 'bg-red-100 text-red-800 border-red-300', dot: 'bg-red-600' },
};

export function RecentAlertsCard({ alerts = [], onViewAll }) {
  return (
    <div className="bg-white rounded-2xl shadow-card border border-slate-100 p-4 flex flex-col">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-bold text-slate-900">Recent Alerts</h3>
        <button
          type="button"
          onClick={onViewAll}
          className="text-xs font-semibold text-emerald-700 hover:text-emerald-900"
        >
          View All
        </button>
      </div>

      <div className="space-y-2.5 flex-1">
        {alerts.length === 0 && (
          <p className="text-xs text-slate-500 py-4 text-center">No alert events recorded yet.</p>
        )}
        {alerts.slice(0, 4).map((alert) => {
          const isCrit = alert.risk_percentage >= 75;
          const isHigh = alert.risk_percentage >= 70;
          const iconColor = isCrit
            ? 'bg-red-100 text-red-600'
            : isHigh
            ? 'bg-orange-100 text-orange-600'
            : 'bg-emerald-100 text-emerald-700';

          return (
            <div
              key={alert.id}
              onClick={onViewAll}
              className="flex items-center gap-3 p-2 rounded-xl hover:bg-slate-50 cursor-pointer transition border border-transparent hover:border-slate-100"
            >
              <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${iconColor}`}>
                <AlertCircle className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-slate-800 truncate">
                    {isCrit ? 'Critical Risk Detected' : isHigh ? 'High Risk Warning' : 'Advisory Notice'}
                  </p>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                    {alert.risk_percentage.toFixed(0)}%
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 truncate">
                  {alert.area} • {alert.district}
                </p>
                <p className="text-[10px] text-slate-400">
                  {alert.alert_type} ({alert.status}) •{' '}
                  {new Date(alert.created_at).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function LiveSensorTable({ rows = [], onSelectRow }) {
  return (
    <div className="bg-white rounded-2xl shadow-card border border-slate-100 p-4">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Radio className="w-4 h-4 text-emerald-600" />
          <h3 className="text-sm font-bold text-slate-900">Live Sensor &amp; Telemetry Data</h3>
        </div>
        <span className="text-[11px] font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
          Live
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-100 text-[11px] text-slate-500 font-semibold">
              <th className="py-2 pr-2">Location</th>
              <th className="py-2 px-2">Status</th>
              <th className="py-2 pl-2 text-right">Moisture</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-xs">
            {rows.slice(0, 5).map((row) => {
              const style = LEVEL_STYLES[row.status] || LEVEL_STYLES.LOW;
              return (
                <tr
                  key={`${row.district}-${row.area}`}
                  onClick={() => onSelectRow && onSelectRow(row)}
                  className="hover:bg-emerald-50/40 cursor-pointer transition"
                >
                  <td className="py-2.5 pr-2">
                    <div className="font-semibold text-slate-800 truncate max-w-[120px]">
                      {row.area}
                    </div>
                    <div className="text-[10px] text-slate-400">{row.district}</div>
                  </td>
                  <td className="py-2.5 px-2">
                    <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                      <span className={`w-2 h-2 rounded-full ${style.dot}`} />
                      <span>{row.status}</span>
                    </span>
                  </td>
                  <td className="py-2.5 pl-2 text-right font-semibold text-slate-700">
                    {row.soil_moisture.toFixed(0)}%
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function RiskExplainabilityCard({ prediction, onTriggerAlert, triggeringAlert }) {
  const factors = prediction?.explanation_factors || [];
  const levelStyle = LEVEL_STYLES[prediction?.risk_level || 'LOW'] || LEVEL_STYLES.LOW;

  const chartData = {
    labels: factors.map((f) => `${f.factor.split(' ').slice(0, 2).join(' ')}: ${f.value}`),
    datasets: [
      {
        label: 'Risk Contribution',
        data: factors.map((f) => f.impact),
        backgroundColor: factors.map((f) => (f.impact >= 0 ? '#E11D48' : '#0284C7')),
        borderRadius: 4,
        barThickness: 14,
      },
    ],
  };

  const chartOptions = {
    indexAxis: 'y',
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        callbacks: {
          label: (ctx) => {
            const val = Number(ctx.raw);
            return val >= 0
              ? `Increasing risk (+${(val * 100).toFixed(0)} pts)`
              : `Reducing risk (${(val * 100).toFixed(0)} pts)`;
          },
        },
      },
    },
    scales: {
      x: {
        min: -1,
        max: 1,
        grid: { color: '#F1F5F9' },
        ticks: { display: false },
      },
      y: {
        grid: { display: false },
        ticks: { font: { size: 11 }, color: '#334155' },
      },
    },
  };

  return (
    <div className="bg-white rounded-2xl shadow-card border border-slate-100 p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-slate-900">AI Risk &amp; Explainable Factors</h3>
        <span
          className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${levelStyle.badge}`}
        >
          {prediction?.risk_level || 'LOW'}
        </span>
      </div>

      {/* Ensemble Breakdown */}
      <div className="grid grid-cols-3 gap-2 bg-slate-50 rounded-xl p-2.5 border border-slate-100 text-center">
        <div>
          <div className="text-[10px] text-slate-500 font-medium">Final Risk</div>
          <div className="text-base font-extrabold text-slate-900">
            {prediction ? `${prediction.final_risk.toFixed(1)}%` : '--'}
          </div>
        </div>
        <div className="border-x border-slate-200">
          <div className="text-[10px] text-slate-500 font-medium">XGBoost</div>
          <div className="text-base font-bold text-emerald-700">
            {prediction ? `${prediction.xgboost_risk.toFixed(1)}%` : '--'}
          </div>
        </div>
        <div>
          <div className="text-[10px] text-slate-500 font-medium">Random Forest</div>
          <div className="text-base font-bold text-sky-700">
            {prediction ? `${prediction.random_forest_risk.toFixed(1)}%` : '--'}
          </div>
        </div>
      </div>

      {/* Diverging SHAP-style Feature Bar Chart */}
      <div className="h-44">
        <Bar data={chartData} options={chartOptions} />
      </div>

      <div className="flex items-center justify-center gap-5 text-[11px] text-slate-500">
        <span className="inline-flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-sm bg-[#0284C7]" />
          Reducing risk
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-sm bg-[#E11D48]" />
          Increasing risk
        </span>
      </div>

      <div className="bg-emerald-50/70 border border-emerald-100 rounded-xl p-2.5 text-xs text-slate-700">
        <strong className="text-[#0B3D2E]">AI Decision Explanation: </strong>
        {prediction?.safety_advice || 'Select a hill corridor to inspect contributing factors.'}
      </div>

      {prediction && prediction.final_risk >= 70 && onTriggerAlert && (
        <button
          type="button"
          onClick={onTriggerAlert}
          disabled={triggeringAlert}
          className="w-full inline-flex items-center justify-center gap-2 bg-red-600 hover:bg-red-700 text-white text-xs font-bold py-2 rounded-xl transition disabled:opacity-60"
        >
          <BellRing className="w-4 h-4" />
          <span>{triggeringAlert ? 'Dispatching SMS & Email...' : 'Send Early Warning SMS & Email'}</span>
        </button>
      )}
    </div>
  );
}

export function CommunityReportsCard({ reports = [], onFocusMap, onViewAll }) {
  return (
    <div className="bg-white rounded-2xl shadow-card border border-slate-100 p-4">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-bold text-slate-900">Community Danger Reports</h3>
        <button
          type="button"
          onClick={onViewAll}
          className="text-xs font-semibold text-emerald-700 hover:text-emerald-900"
        >
          View All
        </button>
      </div>

      <div className="space-y-3">
        {reports.slice(0, 3).map((rep) => (
          <div key={rep.id} className="flex items-start gap-3">
            {rep.image_path ? (
              <img
                src={resolveAssetUrl(rep.image_path)}
                alt={rep.hazard_type}
                className="w-12 h-12 rounded-xl object-cover border border-slate-200 shrink-0"
              />
            ) : (
              <div className="w-12 h-12 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center shrink-0 text-amber-700">
                <ShieldAlert className="w-5 h-5" />
              </div>
            )}

            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-slate-800 truncate">
                {rep.hazard_type} — {rep.area}
              </p>
              <p className="text-[11px] text-slate-500 truncate">
                {rep.status} • {rep.district}
              </p>
              <button
                type="button"
                onClick={() => onFocusMap && onFocusMap(rep.latitude, rep.longitude)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-600 hover:text-sky-800 mt-0.5"
              >
                <MapPin className="w-3 h-3" />
                <span>(Map link)</span>
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function RiskTrendChart({ trend }) {
  const hasTrend = Array.isArray(trend?.labels) && trend.labels.length > 0;
  const data = {
    labels: trend?.labels || [],
    datasets: [
      {
        label: 'High',
        data: trend?.high || [],
        borderColor: '#DC2626',
        backgroundColor: 'rgba(220, 38, 38, 0.08)',
        tension: 0.35,
        pointRadius: 3,
      },
      {
        label: 'Medium',
        data: trend?.medium || [],
        borderColor: '#D97706',
        backgroundColor: 'rgba(217, 119, 6, 0.08)',
        tension: 0.35,
        pointRadius: 3,
      },
      {
        label: 'Low',
        data: trend?.low || [],
        borderColor: '#16A34A',
        backgroundColor: 'rgba(22, 163, 74, 0.08)',
        tension: 0.35,
        pointRadius: 3,
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'top',
        align: 'end',
        labels: { boxWidth: 10, usePointStyle: true, font: { size: 11 } },
      },
    },
    scales: {
      x: { grid: { display: false }, ticks: { font: { size: 11 } } },
      y: { beginAtZero: true, grid: { color: '#F1F5F9' }, ticks: { font: { size: 11 } } },
    },
  };

  return (
    <div className="bg-white rounded-2xl shadow-card border border-slate-100 p-4">
      <h3 className="text-sm font-bold text-slate-900 mb-2">Risk Trend (Last 7 Days)</h3>
      <div className="h-44 flex items-center justify-center">
        {hasTrend ? (
          <Line data={data} options={options} />
        ) : (
          <span className="text-xs text-slate-400">Waiting for backend telemetry trend...</span>
        )}
      </div>
    </div>
  );
}

export function SatelliteViewerCard({ passes = [], prediction = null }) {
  const [idx, setIdx] = useState(0);
  const satMapRef = useRef(null);
  const leafletRef = useRef(null);

  const activePass = passes[idx] || {
    title: 'Hill Corridor Satellite Pass',
    date: 'Awaiting pass',
    sensor: 'Sentinel-2 L2A',
    ndwi_note: 'Select a corridor to inspect satellite pass',
    lat: prediction?.latitude,
    lon: prediction?.longitude,
  };

  const targetLat = activePass.lat ?? prediction?.latitude;
  const targetLon = activePass.lon ?? prediction?.longitude;

  useEffect(() => {
    if (!satMapRef.current || leafletRef.current || !targetLat || !targetLon) return;
    const map = L.map(satMapRef.current, {
      center: [targetLat, targetLon],
      zoom: 12,
      zoomControl: false,
      attributionControl: false,
      dragging: false,
      scrollWheelZoom: false,
    });
    L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      { maxZoom: 18 }
    ).addTo(map);
    leafletRef.current = map;
    return () => {
      map.remove();
      leafletRef.current = null;
    };
  }, [targetLat, targetLon]);

  useEffect(() => {
    if (leafletRef.current && targetLat && targetLon) {
      leafletRef.current.setView([targetLat, targetLon], 12);
    }
  }, [targetLat, targetLon]);

  const cyclePass = (delta) => {
    if (!passes.length) return;
    setIdx((prev) => (prev + delta + passes.length) % passes.length);
  };

  return (
    <div className="bg-white rounded-2xl shadow-card border border-slate-100 p-4 flex flex-col">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <Satellite className="w-4 h-4 text-emerald-700" />
          <h3 className="text-sm font-bold text-slate-900">Recent Satellite Imagery</h3>
        </div>
        <span className="text-[11px] font-semibold text-emerald-700 inline-flex items-center gap-1">
          <CheckCircle2 className="w-3.5 h-3.5" />
          Live Feed
        </span>
      </div>

      <div className="relative h-44 rounded-xl overflow-hidden bg-gradient-to-br from-[#0F2F24] via-[#1B4332] to-[#0B1E17] border border-slate-200">
        {/* Built-in SAR/terrain contour layer visible instantly under Sentinel/ESRI tiles */}
        <svg
          aria-hidden="true"
          viewBox="0 0 400 180"
          className="absolute inset-0 w-full h-full opacity-35 pointer-events-none"
        >
          <path d="M0,120 Q80,60 180,105 T400,75" fill="none" stroke="#34D399" strokeWidth="1.2" />
          <path d="M0,145 Q120,90 220,130 T400,105" fill="none" stroke="#6EE7B7" strokeWidth="1" />
          <circle cx="215" cy="95" r="28" fill="rgba(239,68,68,0.22)" stroke="#F87171" strokeDasharray="3 3" />
        </svg>
        <div ref={satMapRef} className="w-full h-full pointer-events-none relative z-[100]" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/25 pointer-events-none z-[400]" />

        <button
          type="button"
          onClick={() => cyclePass(-1)}
          className="absolute left-2 top-1/2 -translate-y-1/2 z-[410] p-1.5 rounded-full bg-black/50 hover:bg-black/75 text-white transition"
          aria-label="Previous Satellite Pass"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => cyclePass(1)}
          className="absolute right-2 top-1/2 -translate-y-1/2 z-[410] p-1.5 rounded-full bg-black/50 hover:bg-black/75 text-white transition"
          aria-label="Next Satellite Pass"
        >
          <ChevronRight className="w-4 h-4" />
        </button>

        <div className="absolute bottom-2.5 left-3 right-3 z-[410] flex items-end justify-between gap-2 text-white">
          <div className="min-w-0">
            <div className="text-xs font-bold truncate">{activePass.date}</div>
            <div className="text-[10px] text-slate-200 truncate">{activePass.ndwi_note}</div>
          </div>
          <span className="text-[11px] font-semibold bg-black/55 px-2 py-0.5 rounded shrink-0">
            {activePass.sensor}
          </span>
        </div>
      </div>
    </div>
  );
}
