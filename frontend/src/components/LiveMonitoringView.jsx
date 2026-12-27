import React, { useCallback, useEffect, useState } from 'react';
import { Activity, CloudRain, Droplets, MapPin, RefreshCw, Thermometer, Wind, Wifi, WifiOff } from 'lucide-react';
import { monitoringApi } from '../api/client.js';
import L from 'leaflet';

const DEFAULT_LOCATION = { label: 'Chikkamagaluru, Karnataka', lat: 13.3161, lon: 75.7720 };
const fmt = (value, suffix = '') => value === null || value === undefined ? '—' : `${Number(value).toFixed(1)}${suffix}`;

function Metric({ icon: Icon, label, value, note }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex items-center gap-2 text-slate-500 text-xs font-semibold"><Icon className="w-4 h-4 text-emerald-700" />{label}</div>
      <div className="mt-2 text-2xl font-extrabold text-slate-900">{value}</div>
      {note && <div className="mt-1 text-[11px] text-slate-500">{note}</div>}
    </div>
  );
}

function ProviderCard({ title, data }) {
  const ok = data?.status === 'ok';
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-bold text-slate-900">{title}</h3>
        <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${ok ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
          {ok ? 'Connected' : data?.status === 'not_configured' ? 'API key missing' : 'Unavailable'}
        </span>
      </div>
      {ok ? (
        <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
          <div><div className="text-slate-500">Temperature</div><b className="text-lg text-slate-900">{fmt(data.temperature_c, ' °C')}</b></div>
          <div><div className="text-slate-500">Humidity</div><b className="text-lg text-slate-900">{fmt(data.humidity_pct, '%')}</b></div>
          <div><div className="text-slate-500">Wind</div><b className="text-lg text-slate-900">{fmt(data.wind_speed_mps, ' m/s')}</b></div>
          <div><div className="text-slate-500">Next 24h rain</div><b className="text-lg text-slate-900">{fmt(data.rain_next_24h_mm, ' mm')}</b></div>
        </div>
      ) : <p className="mt-3 text-xs text-slate-500">{data?.message || 'Add the API key to the backend .env file and restart the server.'}</p>}
      {ok && <p className="mt-3 text-[10px] text-slate-400">{data.weather || data.source_note}</p>}
    </div>
  );
}

export default function LiveMonitoringView() {
  const [selectedLocation, setSelectedLocation] = useState(DEFAULT_LOCATION);
  const [searchText, setSearchText] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [lastUpdated, setLastUpdated] = useState(null);
  const mapElementRef = React.useRef(null);
  const mapRef = React.useRef(null);
  const markerRef = React.useRef(null);

  const load = useCallback(async (force = false) => {
    setLoading(true);
    setError('');
    try {
      const result = await monitoringApi.getLive({ district: selectedLocation.label, lat: selectedLocation.lat, lon: selectedLocation.lon, refresh: force });
      setData(result);
      setLastUpdated(new Date());
    } catch (err) {
     const detail = err.response?.data?.detail;
setError(typeof detail === 'string' ? detail : JSON.stringify(detail || 'Unable to load weather monitoring. Check that the backend is running.'));
    } finally {
      setLoading(false);
    }
  }, [selectedLocation]);

  useEffect(() => {
    load(false);
    const timer = window.setInterval(() => load(false), 10 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, [load]);

  // Dedicated Live Monitoring map: follows the searched Indian location independently
  // of the main landslide-risk map and its prediction coordinates.
  useEffect(() => {
    if (!mapElementRef.current || mapRef.current) return;
    const map = L.map(mapElementRef.current, { center: [selectedLocation.lat, selectedLocation.lon], zoom: 6 });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19, attribution: '&copy; OpenStreetMap contributors'
    }).addTo(map);
    markerRef.current = L.marker([selectedLocation.lat, selectedLocation.lon]).addTo(map);
    mapRef.current = map;
    const timer = window.setTimeout(() => map.invalidateSize(), 150);
    return () => { window.clearTimeout(timer); map.remove(); mapRef.current = null; markerRef.current = null; };
  }, []);

  useEffect(() => {
  if (!mapRef.current) return;

  const lat = Number(selectedLocation.lat);
  const lon = Number(selectedLocation.lon);

  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;

  const point = [lat, lon];

  mapRef.current.setView(point, 10, { animate: true });
  markerRef.current?.setLatLng(point);
  markerRef.current?.bindPopup(selectedLocation.label).openPopup();
  mapRef.current.invalidateSize();
}, [selectedLocation.lat, selectedLocation.lon, selectedLocation.label]);
  const providers = data?.providers || {};
  const open = providers.openweather?.status === 'ok' ? providers.openweather : null;
  const tomorrow = providers.tomorrow?.status === 'ok' ? providers.tomorrow : null;
  const rainfall = open?.rain_next_24h_mm ?? tomorrow?.rain_next_24h_mm;
  const temperature = open?.temperature_c ?? tomorrow?.temperature_c;
  const humidity = open?.humidity_pct ?? tomorrow?.humidity_pct;
  const wind = open?.wind_speed_mps ?? tomorrow?.wind_speed_mps;
  const connected = Boolean(open || tomorrow);

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-7 space-y-6">
      <section className="rounded-3xl bg-gradient-to-br from-[#073B2B] to-[#12664B] p-6 sm:p-8 text-white shadow-lg">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold"><Activity className="w-4 h-4" /> Weather-based monitoring</div>
            <h1 className="mt-3 text-2xl sm:text-3xl font-extrabold">Live Environmental Monitoring</h1>
            <p className="mt-2 max-w-2xl text-sm text-emerald-100">Live weather observations and forecasts for searched cities, districts and villages across India. No physical sensors required.</p>
          </div>
          <div className="flex items-center gap-2 text-xs text-emerald-100">
            {connected ? <Wifi className="w-4 h-4" /> : <WifiOff className="w-4 h-4" />}
            {connected ? 'At least one provider connected' : 'Waiting for API keys'}
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-700"><MapPin className="w-4 h-4 text-emerald-700" /> Search any Indian location</div>
        <form className="flex flex-col sm:flex-row gap-2" onSubmit={async (event) => {
          event.preventDefault();
          if (searchText.trim().length < 2) return;
          setSearching(true); setSearchError(''); setSearchResults([]);
          try { const results = await monitoringApi.searchLocations(searchText.trim()); setSearchResults(results); if (!results.length) setSearchError('No matching Indian locations found. Try a city, district or village name.'); }
          catch (err) { setSearchError(err.response?.data?.detail || 'Location search failed. Please try again.'); }
          finally { setSearching(false); }
        }}>
          <input value={searchText} onChange={(event) => setSearchText(event.target.value)} placeholder="Example: Wayanad, Meppadi, Himachal Pradesh…" className="min-w-0 flex-1 rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-emerald-600" />
          <button type="submit" disabled={searching || searchText.trim().length < 2} className="rounded-xl bg-[#0B3D2E] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{searching ? 'Searching…' : 'Search location'}</button>
          <button type="button" onClick={() => load(true)} disabled={loading} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 disabled:opacity-50"><RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /> Refresh</button>
        </form>
        {searchError && <p className="text-xs text-amber-700">{searchError}</p>}
        {searchResults.length > 0 && <div className="grid gap-2">{searchResults.map((item, index) => <button type="button" key={`${item.latitude}-${item.longitude}-${index}`} onClick={() => { setSelectedLocation({ label: item.display_name, lat: item.latitude, lon: item.longitude }); setSearchResults([]); setSearchText(item.display_name); }} className="rounded-xl border border-slate-200 px-3 py-2 text-left hover:border-emerald-500 hover:bg-emerald-50"><span className="block text-sm font-semibold text-slate-800">{item.name}</span><span className="block text-xs text-slate-500">{item.display_name}</span></button>)}</div>}
        <p className="text-xs text-slate-500">Currently monitoring: <span className="font-semibold text-slate-700">{selectedLocation.label}</span> · {selectedLocation.lat.toFixed(4)}, {selectedLocation.lon.toFixed(4)}</p>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-bold text-slate-900">Selected monitoring location</h2>
          <span className="text-xs text-slate-500">India-wide location map</span>
        </div>
        <div ref={mapElementRef} className="w-full h-[320px] rounded-xl overflow-hidden z-0" />
        <p className="text-xs text-slate-500">Map pin follows the selected search result. Weather data is requested using the same coordinates.</p>
      </section>

      {error && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}
      {loading && !data && <div className="rounded-xl bg-white p-8 text-center text-sm text-slate-500">Connecting to weather providers…</div>}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        <Metric icon={Thermometer} label="Temperature" value={fmt(temperature, ' °C')} note="First available provider" />
        <Metric icon={Droplets} label="Relative humidity" value={fmt(humidity, '%')} note="Weather-model observation" />
        <Metric icon={Wind} label="Wind speed" value={fmt(wind, ' m/s')} note="Weather-model observation" />
        <Metric icon={CloudRain} label="Forecast rainfall" value={fmt(rainfall, ' mm')} note="Next 24 hours, when supplied" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ProviderCard title="OpenWeather" data={providers.openweather} />
        <ProviderCard title="Tomorrow.io" data={providers.tomorrow} />
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-2">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-bold text-slate-900">Monitoring data quality</h2>
          <span className={`text-xs font-bold ${connected ? 'text-emerald-700' : 'text-amber-700'}`}>{connected ? 'Weather feed available' : 'Not connected'}</span>
        </div>
        <p className="text-xs leading-5 text-slate-600">{data?.monitoring_note || 'Configure provider API keys in the backend .env file. API keys must never be placed in frontend code.'}</p>
        <p className="text-[11px] text-slate-500">Last checked: {lastUpdated ? lastUpdated.toLocaleString() : 'Not yet checked'} · Automatic refresh every 10 minutes.</p>
        <p className="text-[11px] text-slate-500">This page reports weather conditions and forecasts. It does not measure soil movement, pore pressure or actual slope displacement and must not be used as a standalone emergency warning service.</p>
      </div>
    </div>
  );
}
