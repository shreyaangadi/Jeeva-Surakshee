import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Compass,
  Navigation,
  Route,
  ShieldCheck,
} from 'lucide-react';
import { locationsApi, routeApi } from '../api/client.js';
import LandslideMap from './LandslideMap.jsx';

export default function RoutePlannerView({
  areas = [],
  slides = [],
  reports = [],
  prediction,
}) {
  const [allLocations, setAllLocations] = useState(areas);
  const [origin, setOrigin] = useState('');
  const [destination, setDestination] = useState('');
  const [routeResult, setRouteResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    locationsApi
      .getAreas()
      .then((res) => {
        if (Array.isArray(res) && res.length) setAllLocations(res);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!origin && areas.length > 0) {
      setOrigin(areas[0].area);
    } else if (!origin && prediction?.area) {
      setOrigin(prediction.area);
    }
    if (!destination) {
      if (areas.length > 1) {
        setDestination(areas[1].area);
      } else if (prediction?.district) {
        setDestination(`${prediction.district} Town`);
      }
    }
  }, [areas, prediction]);

  const handlePlan = async (e) => {
    e.preventDefault();
    if (!origin.trim() || !destination.trim()) {
      setError('Please enter both origin and destination.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await routeApi.computeSafeRoute({
        origin: origin.trim(),
        destination: destination.trim(),
      });
      setRouteResult(res);
    } catch (err) {
      setError(err.response?.data?.detail || 'Unable to compute route. Ensure ML service is ready.');
    } finally {
      setLoading(false);
    }
  };

  const quickCorridors = (areas.length >= 2 ? areas : allLocations).slice(0, 6);

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div className="bg-white rounded-2xl shadow-card border border-slate-100 p-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-700">
              <Route className="w-4 h-4" />
              <span>Safest Hill Route</span>
            </div>
            <h2 className="text-xl font-extrabold text-slate-900 mt-1">
              AI-Guided Safe Hill Road Route Planner
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Evaluates historical GSI landslide clusters, terrain corridors, and live community
              road-crack reports to recommend the safest path.
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs font-semibold">
            <span className="inline-flex items-center gap-1.5 text-emerald-700">
              <span className="w-5 h-1.5 rounded-full bg-[#16A34A]" />
              Recommended Safest Route
            </span>
            <span className="inline-flex items-center gap-1.5 text-red-600">
              <span className="w-5 border-t-2 border-dashed border-[#DC2626]" />
              Risky Route
            </span>
          </div>
        </div>

        <form onSubmit={handlePlan} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-4">
            <label className="block text-xs font-semibold text-slate-600 mb-1">Origin</label>
            <input
              type="text"
              list="route-locations-list"
              value={origin}
              onChange={(e) => setOrigin(e.target.value)}
              placeholder="Select or type hill area / district"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#0B3D2E] focus:ring-2 focus:ring-emerald-600/20 outline-none"
            />
          </div>
          <div className="md:col-span-4">
            <label className="block text-xs font-semibold text-slate-600 mb-1">Destination</label>
            <input
              type="text"
              list="route-locations-list"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              placeholder="Select or type destination area / district"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#0B3D2E] focus:ring-2 focus:ring-emerald-600/20 outline-none"
            />
          </div>
          <datalist id="route-locations-list">
            {allLocations.map((loc, idx) => (
              <option key={`${loc.district}-${loc.area}-${idx}`} value={loc.area}>
                {loc.district}, {loc.state}
              </option>
            ))}
          </datalist>
          <div className="md:col-span-4 flex gap-2">
            <button
              type="submit"
              disabled={loading}
              className="flex-1 inline-flex items-center justify-center gap-2 bg-[#0B3D2E] hover:bg-[#0F5132] text-white font-semibold text-sm px-5 py-2.5 rounded-xl shadow transition disabled:opacity-60"
            >
              <Compass className="w-4 h-4" />
              <span>{loading ? 'Analyzing Corridor...' : 'Find Safest Hill Route'}</span>
            </button>
          </div>
        </form>

        {quickCorridors.length >= 2 && (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
            <span className="text-slate-500 font-medium">Quick corridors:</span>
            {quickCorridors.slice(0, 4).map((item, idx) => (
              <button
                key={`${item.area}-${idx}`}
                type="button"
                onClick={() => {
                  if (idx % 2 === 0) setOrigin(item.area);
                  else setDestination(item.area);
                }}
                className="px-2.5 py-1 rounded-full bg-slate-100 hover:bg-emerald-50 text-slate-700 hover:text-emerald-800 border border-slate-200 transition"
              >
                {item.area}
              </button>
            ))}
          </div>
        )}

        {error && (
          <div className="mt-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
            {error}
          </div>
        )}
      </div>

      {/* Interactive Map + Route Telemetry Side Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8">
          <LandslideMap
            prediction={prediction}
            slides={slides}
            reports={reports}
            routeData={routeResult}
            heightClass="h-[520px]"
          />
        </div>

        <div className="lg:col-span-4 space-y-4">
          {routeResult ? (
            <>
              <div className="bg-white rounded-2xl shadow-card border border-slate-100 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Route Safety Score
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
                    {routeResult.route_safety_score.toFixed(0)} / 100
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                    <div className="flex items-center gap-1.5 text-emerald-800 text-xs font-bold">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Safe Route</span>
                    </div>
                    <div className="text-lg font-extrabold text-slate-900 mt-1">
                      {routeResult.safe_route.distance_km} km
                    </div>
                    <div className="text-[11px] text-slate-600 flex items-center gap-1 mt-0.5">
                      <Clock className="w-3 h-3" />
                      <span>~{routeResult.safe_route.estimated_time_min} mins</span>
                    </div>
                    <div className="text-[11px] text-emerald-700 font-semibold mt-1">
                      {routeResult.safe_route.nearby_landslides} slides along buffer
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-red-50 border border-red-200">
                    <div className="flex items-center gap-1.5 text-red-700 text-xs font-bold">
                      <AlertTriangle className="w-4 h-4" />
                      <span>Risky Route</span>
                    </div>
                    <div className="text-lg font-extrabold text-slate-900 mt-1">
                      {routeResult.risky_route.distance_km} km
                    </div>
                    <div className="text-[11px] text-slate-600 flex items-center gap-1 mt-0.5">
                      <Clock className="w-3 h-3" />
                      <span>~{routeResult.risky_route.estimated_time_min} mins</span>
                    </div>
                    <div className="text-[11px] text-red-700 font-semibold mt-1">
                      {routeResult.risky_route.nearby_landslides} slides along buffer
                    </div>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700">
                  <div className="font-bold text-[#0B3D2E] flex items-center gap-1.5 mb-1">
                    <ShieldCheck className="w-4 h-4" />
                    <span>Travel Advice</span>
                  </div>
                  <p>{routeResult.travel_advice}</p>
                </div>

                <div className="space-y-1.5">
                  <div className="text-xs font-bold text-slate-800">Risk Warnings</div>
                  {routeResult.risk_warnings.map((w, idx) => (
                    <div
                      key={idx}
                      className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5"
                    >
                      {w}
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white rounded-2xl shadow-card border border-slate-100 p-4">
                <h3 className="text-sm font-bold text-slate-900 mb-2">
                  Nearby Landslides ({routeResult.nearby_landslides.length})
                </h3>
                <div className="max-h-56 overflow-y-auto custom-scrollbar space-y-2 pr-1">
                  {routeResult.nearby_landslides.length === 0 && (
                    <p className="text-xs text-slate-500">No mapped GSI slides near corridor.</p>
                  )}
                  {routeResult.nearby_landslides.map((s, idx) => (
                    <div
                      key={`${s.slide_name}-${idx}`}
                      className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-slate-800 truncate">{s.slide_name}</span>
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-red-100 text-red-700 shrink-0">
                          {s.distance_to_route_km} km
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-600 truncate mt-0.5">
                        {s.road_location} • {s.material}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <div className="bg-white rounded-2xl shadow-card border border-slate-100 p-6 text-center space-y-2">
              <Navigation className="w-8 h-8 text-emerald-700 mx-auto" />
              <h3 className="text-sm font-bold text-slate-900">Ready to Analyze Corridor</h3>
              <p className="text-xs text-slate-500">
                Enter an origin and destination hill station or highway above and click{' '}
                <strong>Find Safest Hill Route</strong> to compare the green recommended bypass
                against risky ghat alignments.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
