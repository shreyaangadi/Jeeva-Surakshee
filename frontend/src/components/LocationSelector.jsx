import React from 'react';
import { Crosshair, MapPin, Navigation, RefreshCw } from 'lucide-react';

export default function LocationSelector({
  states,
  districts,
  areas,
  selectedState,
  selectedDistrict,
  selectedArea,
  onChangeState,
  onChangeDistrict,
  onChangeArea,
  onUseGps,
  mapSelectMode,
  onToggleMapSelect,
  onRefresh,
  loading,
  booting,
  backendError,
}) {
  const emptyStateLabel = booting
    ? 'Loading states...'
    : backendError
    ? 'Backend offline (Port 8000)'
    : 'Select State';
  const emptyDistrictLabel = booting
    ? 'Loading districts...'
    : backendError
    ? 'Backend offline (Port 8000)'
    : 'No districts available';
  const emptyAreaLabel = booting
    ? 'Loading corridors...'
    : backendError
    ? 'Backend offline'
    : 'Select Corridor';

  return (
    <section className="max-w-[1440px] mx-auto px-4 sm:px-6 mt-5">
      <div className="bg-white rounded-2xl shadow-card border border-slate-100 p-4">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 flex-1">
            {/* State Dropdown */}
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                State
              </label>
              <select
                value={selectedState}
                onChange={(e) => onChangeState(e.target.value)}
                disabled={states.length === 0}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm font-medium text-slate-800 focus:border-[#0B3D2E] focus:ring-2 focus:ring-emerald-600/20 outline-none disabled:opacity-60"
              >
                {states.length === 0 && <option value="">{emptyStateLabel}</option>}
                {states.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            {/* District Dropdown */}
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                District
              </label>
              <select
                value={selectedDistrict}
                onChange={(e) => onChangeDistrict(e.target.value)}
                disabled={districts.length === 0}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm font-medium text-slate-800 focus:border-[#0B3D2E] focus:ring-2 focus:ring-emerald-600/20 outline-none disabled:opacity-60"
              >
                {districts.length === 0 && <option value="">{emptyDistrictLabel}</option>}
                {districts.map((dist) => (
                  <option key={dist} value={dist}>
                    {dist}
                  </option>
                ))}
              </select>
            </div>

            {/* Area / Road Locality Dropdown */}
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Area / Hill Road Corridor
              </label>
              <select
                value={selectedArea}
                onChange={(e) => onChangeArea(e.target.value)}
                disabled={areas.length === 0}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm font-medium text-slate-800 focus:border-[#0B3D2E] focus:ring-2 focus:ring-emerald-600/20 outline-none disabled:opacity-60"
              >
                {areas.length === 0 && <option value="">{emptyAreaLabel}</option>}
                {areas.map((item) => (
                  <option key={`${item.district}-${item.area}`} value={item.area}>
                    {item.area}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onUseGps}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-[#0B3D2E] border border-emerald-200 text-xs sm:text-sm font-semibold transition"
            >
              <Navigation className="w-4 h-4" />
              <span>GPS Location</span>
            </button>

            <button
              type="button"
              onClick={onToggleMapSelect}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-semibold transition ${
                mapSelectMode
                  ? 'bg-[#0B3D2E] text-white border-[#0B3D2E] shadow-md'
                  : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
              }`}
            >
              <Crosshair className="w-4 h-4" />
              <span>{mapSelectMode ? 'Click Map to Predict...' : 'Map Select'}</span>
            </button>

            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs sm:text-sm font-medium transition disabled:opacity-60"
              title="Re-run AI Inference"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-emerald-600' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
          </div>
        </div>

        {mapSelectMode && (
          <div className="mt-2.5 flex items-center gap-2 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-1.5">
            <MapPin className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
            <span>
              <strong>Map Select Active:</strong> Click anywhere on the Leaflet map below to compute
              real-time XGBoost + Random Forest landslide risk for that exact coordinate.
            </span>
          </div>
        )}
      </div>
    </section>
  );
}
