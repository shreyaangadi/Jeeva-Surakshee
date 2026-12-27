import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Camera, Crosshair, MapPin, Navigation, UploadCloud, X } from 'lucide-react';
import { reportApi, riskApi } from '../api/client.js';

const HAZARD_TYPES = [
  'Minor Surface Crack',
  'Road Subsidence',
  'Rockfall',
  'Debris Flow',
  'Water Seepage',
];

export default function ReportCrackModal({
  isOpen,
  onClose,
  onSubmitted,
  user,
  defaultState,
  defaultDistrict,
  defaultArea,
  defaultLat,
  defaultLon,
}) {
  const [hazardType, setHazardType] = useState(HAZARD_TYPES[0]);
  const [description, setDescription] = useState('');
  const [stateName, setStateName] = useState(defaultState || '');
  const [districtName, setDistrictName] = useState(defaultDistrict || '');
  const [areaName, setAreaName] = useState(defaultArea || '');
  const [latitude, setLatitude] = useState(defaultLat ?? 30.402);
  const [longitude, setLongitude] = useState(defaultLon ?? 79.321);
  const [reporterName, setReporterName] = useState(user?.full_name || '');
  const [reporterPhone, setReporterPhone] = useState(user?.phone_number || '');
  const [photoFile, setPhotoFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [showMapPicker, setShowMapPicker] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const pickerContainerRef = useRef(null);
  const pickerMapRef = useRef(null);
  const pickerMarkerRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      if (defaultState) setStateName(defaultState);
      if (defaultDistrict) setDistrictName(defaultDistrict);
      if (defaultArea) setAreaName(defaultArea);
      if (defaultLat !== undefined && defaultLat !== null) setLatitude(defaultLat);
      if (defaultLon !== undefined && defaultLon !== null) setLongitude(defaultLon);
      if (user) {
        setReporterName(user.full_name || '');
        setReporterPhone(user.phone_number || '');
      }
      setError('');
    } else {
      setShowMapPicker(false);
    }
  }, [isOpen, defaultState, defaultDistrict, defaultArea, defaultLat, defaultLon, user]);

  // Interactive Leaflet mini-map for Manual Map Selection inside the modal
  useEffect(() => {
    if (!isOpen || !showMapPicker || !pickerContainerRef.current) return;

    const map = L.map(pickerContainerRef.current, {
      center: [latitude, longitude],
      zoom: 12,
    });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    const pinIcon = L.divIcon({
      className: 'js-modal-pin',
      html: '<div style="width:18px;height:18px;border-radius:9999px;background:#DC2626;border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,0.45);"></div>',
      iconSize: [18, 18],
      iconAnchor: [9, 9],
    });

    const marker = L.marker([latitude, longitude], { icon: pinIcon }).addTo(map);
    pickerMapRef.current = map;
    pickerMarkerRef.current = marker;

    map.on('click', async (e) => {
      const lat = Number(e.latlng.lat.toFixed(5));
      const lon = Number(e.latlng.lng.toFixed(5));
      setLatitude(lat);
      setLongitude(lon);
      marker.setLatLng([lat, lon]);

      try {
        const resolved = await riskApi.predict({ lat, lon, trigger_alerts: false });
        if (resolved?.state) setStateName(resolved.state);
        if (resolved?.district) setDistrictName(resolved.district);
        if (resolved?.area) setAreaName(resolved.area);
      } catch {
        // Keep manual coordinates even if area lookup fails
      }
    });

    setTimeout(() => map.invalidateSize(), 150);

    return () => {
      map.remove();
      pickerMapRef.current = null;
      pickerMarkerRef.current = null;
    };
  }, [isOpen, showMapPicker]);

  useEffect(() => {
    if (pickerMarkerRef.current && pickerMapRef.current) {
      pickerMarkerRef.current.setLatLng([latitude, longitude]);
      pickerMapRef.current.panTo([latitude, longitude]);
    }
  }, [latitude, longitude]);

  if (!isOpen) return null;

  const handlePhotoChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const valid = ['image/jpeg', 'image/png', 'image/webp'];
    if (!valid.includes(file.type)) {
      setError('Accepted formats: JPG, PNG, or WEBP only.');
      return;
    }
    setError('');
    setPhotoFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleCaptureGps = () => {
    if (!navigator.geolocation) {
      setError('Browser geolocation is unavailable.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(5));
        const lon = Number(pos.coords.longitude.toFixed(5));
        setLatitude(lat);
        setLongitude(lon);
        try {
          const resolved = await riskApi.predict({ lat, lon, trigger_alerts: false });
          if (resolved?.state) setStateName(resolved.state);
          if (resolved?.district) setDistrictName(resolved.district);
          if (resolved?.area) setAreaName(resolved.area);
        } catch {
          // Coordinates still updated
        }
      },
      () => setError('Unable to read GPS location. Check browser location permissions.')
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!description.trim()) {
      setError('Please describe the crack or road hazard observed.');
      return;
    }
    if (!stateName.trim() || !districtName.trim() || !areaName.trim()) {
      setError('State, District, and Area are required.');
      return;
    }
    setSubmitting(true);
    setError('');

    try {
      const fd = new FormData();
      fd.append('hazard_type', hazardType);
      fd.append('description', description.trim());
      fd.append('state', stateName.trim());
      fd.append('district', districtName.trim());
      fd.append('area', areaName.trim());
      fd.append('latitude', String(latitude));
      fd.append('longitude', String(longitude));
      if (reporterName.trim()) fd.append('reporter_name', reporterName.trim());
      if (reporterPhone.trim()) fd.append('reporter_phone', reporterPhone.trim());
      if (photoFile) fd.append('photo', photoFile);

      const created = await reportApi.submitReport(fd);
      setDescription('');
      setPhotoFile(null);
      setPreviewUrl(null);
      onSubmitted(created);
      onClose();
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to upload hazard report.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-xl overflow-hidden my-8">
        <div className="bg-[#0B3D2E] text-white px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Camera className="w-5 h-5 text-emerald-300" />
            <div>
              <h3 className="text-base font-bold">Report Hill Road Danger / Crack</h3>
              <p className="text-[11px] text-emerald-200/80">
                Geo-tagged photos alert authorities &amp; travelers immediately
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Hazard Type</label>
              <select
                value={hazardType}
                onChange={(e) => setHazardType(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-slate-50"
              >
                {HAZARD_TYPES.map((ht) => (
                  <option key={ht} value={ht}>
                    {ht}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Reporter Name
              </label>
              <input
                type="text"
                value={reporterName}
                onChange={(e) => setReporterName(e.target.value)}
                placeholder="Your full name"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">State</label>
              <input
                type="text"
                value={stateName}
                onChange={(e) => setStateName(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">District</label>
              <input
                type="text"
                value={districtName}
                onChange={(e) => setDistrictName(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Area / Road</label>
              <input
                type="text"
                value={areaName}
                onChange={(e) => setAreaName(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </div>

          {/* Coordinates + GPS + Manual Map Selection */}
          <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Latitude
                </label>
                <input
                  type="number"
                  step="0.00001"
                  value={latitude}
                  onChange={(e) => setLatitude(Number(e.target.value))}
                  required
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Longitude
                </label>
                <input
                  type="number"
                  step="0.00001"
                  value={longitude}
                  onChange={(e) => setLongitude(Number(e.target.value))}
                  required
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm"
                />
              </div>
              <button
                type="button"
                onClick={handleCaptureGps}
                className="inline-flex items-center justify-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-3 py-2 rounded-lg transition"
              >
                <Navigation className="w-3.5 h-3.5" />
                <span>Capture GPS</span>
              </button>
              <button
                type="button"
                onClick={() => setShowMapPicker((v) => !v)}
                className={`inline-flex items-center justify-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg border transition ${
                  showMapPicker
                    ? 'bg-[#0B3D2E] text-white border-[#0B3D2E]'
                    : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-300'
                }`}
              >
                <Crosshair className="w-3.5 h-3.5" />
                <span>{showMapPicker ? 'Hide Map' : 'Manual Map'}</span>
              </button>
            </div>

            {showMapPicker && (
              <div className="space-y-1">
                <p className="text-[11px] text-emerald-800 font-medium">
                  Click anywhere on the map below to manually pin the exact crack or slide location:
                </p>
                <div
                  ref={pickerContainerRef}
                  className="w-full h-44 rounded-lg overflow-hidden border border-slate-300 cursor-crosshair"
                />
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Observation Details
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
              placeholder="Describe crack width, falling boulders, blocked lane, or muddy seepage..."
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>

          {/* Photo Upload */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Upload Photo (JPG, PNG, WEBP)
            </label>
            <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 hover:border-emerald-500 rounded-xl p-4 cursor-pointer bg-slate-50/70 transition">
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt="Preview"
                  className="max-h-36 rounded-lg object-cover shadow"
                />
              ) : (
                <div className="text-center space-y-1">
                  <UploadCloud className="w-6 h-6 text-emerald-700 mx-auto" />
                  <p className="text-xs font-semibold text-slate-700">
                    Click to select hazard photo
                  </p>
                  <p className="text-[11px] text-slate-400">Stored directly in uploads/cracks/</p>
                </div>
              )}
              <input
                type="file"
                accept=".jpg,.jpeg,.png,.webp"
                onChange={handlePhotoChange}
                className="hidden"
              />
            </label>
          </div>

          {error && (
            <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#DC2626] hover:bg-red-700 text-white text-xs font-bold shadow transition disabled:opacity-60"
            >
              <MapPin className="w-3.5 h-3.5" />
              <span>{submitting ? 'Submitting Report...' : 'Submit Hazard Report'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
