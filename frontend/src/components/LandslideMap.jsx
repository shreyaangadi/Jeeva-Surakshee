import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Layers, Maximize2, Minimize2, Navigation, Route as RouteIcon } from 'lucide-react';
import { resolveAssetUrl } from '../api/client.js';

const TILE_SOURCES = {
  satellite: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri World Imagery',
  },
  terrain: {
    url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
    attribution: 'Map data &copy; OpenStreetMap contributors, SRTM | OpenTopoMap',
  },
  osm: {
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors',
  },
};

function escapeHtml(value) {
  return String(value ?? 'N/A')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export default function LandslideMap({
  prediction,
  slides = [],
  areas = [],
  reports = [],
  routeData = null,
  focusCoord = null,
  mapSelectMode = false,
  onMapPick,
  heightClass = 'h-[470px]',
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const baseLayerRef = useRef(null);
  const layersGroupRef = useRef(null);

  const [baseStyle, setBaseStyle] = useState('satellite');
  const [showSlides, setShowSlides] = useState(true);
  const [showZones, setShowZones] = useState(true);
  const [showReports, setShowReports] = useState(true);
  const [expanded, setExpanded] = useState(false);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initialLat = prediction?.latitude ?? 30.402;
    const initialLon = prediction?.longitude ?? 79.321;

    const map = L.map(containerRef.current, {
      center: [initialLat, initialLon],
      zoom: 10,
      zoomControl: true,
    });

    const tile = L.tileLayer(TILE_SOURCES.satellite.url, {
      attribution: TILE_SOURCES.satellite.attribution,
      maxZoom: 18,
    }).addTo(map);

    baseLayerRef.current = tile;
    layersGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      baseLayerRef.current = null;
      layersGroupRef.current = null;
    };
  }, []);

  // Update map click handler when mapSelectMode changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const handleClick = (e) => {
      if (mapSelectMode && onMapPick) {
        onMapPick(e.latlng.lat, e.latlng.lng);
      }
    };

    map.on('click', handleClick);
    const el = map.getContainer();
    el.style.cursor = mapSelectMode ? 'crosshair' : '';

    return () => {
      map.off('click', handleClick);
    };
  }, [mapSelectMode, onMapPick]);

  // Switch tile layer (Satellite / Terrain / OSM)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (baseLayerRef.current) {
      map.removeLayer(baseLayerRef.current);
    }
    const cfg = TILE_SOURCES[baseStyle] || TILE_SOURCES.satellite;
    baseLayerRef.current = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      maxZoom: 18,
    }).addTo(map);
  }, [baseStyle]);

  // Recenter cleanly on focusCoord or prediction updates (unless viewing full route)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (focusCoord && focusCoord.lat && focusCoord.lon) {
      map.flyTo([focusCoord.lat, focusCoord.lon], 13, { duration: 0.9 });
      return;
    }
    if (routeData?.safe_route?.coordinates?.length && routeData?.risky_route?.coordinates?.length) {
      const bounds = L.latLngBounds([
        ...routeData.safe_route.coordinates,
        ...routeData.risky_route.coordinates,
      ]);
      map.fitBounds(bounds, { padding: [45, 45] });
      return;
    }
    if (prediction?.latitude && prediction?.longitude) {
      map.flyTo([prediction.latitude, prediction.longitude], 10, { duration: 0.8 });
    }
  }, [prediction?.latitude, prediction?.longitude, focusCoord, routeData]);

  // Render overlays: buffer circles, GSI slide markers, community reports, user pin, safe/risky routes
  useEffect(() => {
    const group = layersGroupRef.current;
    if (!group) return;
    group.clearLayers();

    // 1. Selected location hazard buffer zone & pin
    if (prediction?.latitude && prediction?.longitude) {
      const color = prediction.risk_color || '#EA580C';
      if (showZones) {
        L.circle([prediction.latitude, prediction.longitude], {
          radius: 7500,
          color,
          fillColor: color,
          fillOpacity: 0.18,
          weight: 2,
        })
          .bindTooltip(`${prediction.area} (${prediction.risk_level} — ${prediction.final_risk}%)`)
          .addTo(group);

        L.circle([prediction.latitude, prediction.longitude], {
          radius: 3000,
          color,
          fillColor: color,
          fillOpacity: 0.28,
          weight: 1.5,
          dashArray: '4 4',
        }).addTo(group);
      }

      const activeIcon = L.divIcon({
        className: 'js-active-pin',
        html: `<div style="width:20px;height:20px;border-radius:9999px;background:${color};border:3px solid #ffffff;box-shadow:0 0 0 4px rgba(11,61,46,0.35);"></div>`,
        iconSize: [20, 20],
        iconAnchor: [10, 10],
      });

      L.marker([prediction.latitude, prediction.longitude], { icon: activeIcon })
        .bindPopup(
          `<div style="min-width:210px">
            <div style="font-weight:700;font-size:13px;color:#0B3D2E;">${escapeHtml(prediction.area)}</div>
            <div style="font-size:11px;color:#475569;margin-bottom:6px;">${escapeHtml(prediction.district)}, ${escapeHtml(prediction.state)}</div>
            <div style="font-size:12px;"><strong>Final Risk:</strong> ${prediction.final_risk}% (${escapeHtml(prediction.risk_level)})</div>
            <div style="font-size:12px;"><strong>Soil Moisture:</strong> ${prediction.soil_moisture_pct}%</div>
            <div style="font-size:12px;"><strong>7-Day Rainfall:</strong> ${prediction.weekly_rainfall_mm} mm</div>
          </div>`
        )
        .addTo(group);
    }

    // 2. GSI Landslide Markers + optional mini hazard buffer heatmap
    if (showSlides && Array.isArray(slides)) {
      slides.forEach((s) => {
        if (!Number.isFinite(s.latitude) || !Number.isFinite(s.longitude)) return;

        if (showZones) {
          L.circle([s.latitude, s.longitude], {
            radius: 1600,
            color: '#EA580C',
            fillColor: '#EF4444',
            fillOpacity: 0.14,
            weight: 1,
          }).addTo(group);
        }

        const marker = L.circleMarker([s.latitude, s.longitude], {
          radius: 6.5,
          color: '#FFFFFF',
          weight: 1.5,
          fillColor: '#DC2626',
          fillOpacity: 0.92,
        });

        marker.bindPopup(
          `<div style="min-width:225px;line-height:1.4">
            <div style="font-weight:700;font-size:13px;color:#991B1B;margin-bottom:4px;">${escapeHtml(
              s.slide_name
            )}</div>
            <div style="font-size:12px;"><strong>Road Location:</strong> ${escapeHtml(s.road_location)}</div>
            <div style="font-size:12px;"><strong>Material:</strong> ${escapeHtml(s.material_involved || s.material)}</div>
            <div style="font-size:12px;"><strong>Movement Type:</strong> ${escapeHtml(s.movement_type)}</div>
            <div style="font-size:12px;"><strong>History:</strong> ${escapeHtml(s.history)}</div>
            <div style="font-size:11px;color:#64748B;margin-top:4px;">${escapeHtml(s.district)}, ${escapeHtml(
            s.state
          )}</div>
          </div>`
        );
        marker.addTo(group);
      });
    }

    // 2.5 Active District Road Corridor Overlays (when Route Planner is not overriding)
    if (!routeData && showZones && Array.isArray(areas) && areas.length >= 2) {
      const corridorPts = areas
        .filter((a) => Number.isFinite(a.latitude) && Number.isFinite(a.longitude))
        .slice(0, 8);
      if (corridorPts.length >= 2) {
        for (let i = 0; i < corridorPts.length - 1; i++) {
          const a = corridorPts[i];
          const b = corridorPts[i + 1];
          const segRisk = Math.max(
            Number(a.baseline_risk_score || 0),
            Number(b.baseline_risk_score || 0)
          );
          const segColor =
            segRisk >= 70 ? '#DC2626' : segRisk >= 45 ? '#F59E0B' : '#16A34A';
          L.polyline(
            [
              [a.latitude, a.longitude],
              [b.latitude, b.longitude],
            ],
            {
              color: segColor,
              weight: 4,
              opacity: 0.78,
              dashArray: segRisk >= 70 ? '8, 6' : undefined,
            }
          )
            .bindTooltip(`Corridor: ${a.area} → ${b.area} (${segRisk.toFixed(0)}% risk)`)
            .addTo(group);
        }
      }
    }

    // 3. Community Hazard Reports
    if (showReports && Array.isArray(reports)) {
      reports.forEach((rep) => {
        if (!Number.isFinite(rep.latitude) || !Number.isFinite(rep.longitude)) return;
        const repIcon = L.divIcon({
          className: 'js-report-pin',
          html: `<div style="width:22px;height:22px;border-radius:6px;background:#F59E0B;border:2px solid #FFFFFF;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:12px;color:#111827;box-shadow:0 3px 8px rgba(0,0,0,0.35);">!</div>`,
          iconSize: [22, 22],
          iconAnchor: [11, 11],
        });

        const imgHtml = rep.image_path
          ? `<img src="${escapeHtml(resolveAssetUrl(rep.image_path))}" alt="Crack" style="width:100%;height:90px;object-fit:cover;border-radius:6px;margin-top:6px;" />`
          : '';

        L.marker([rep.latitude, rep.longitude], { icon: repIcon })
          .bindPopup(
            `<div style="min-width:210px">
              <div style="font-weight:700;font-size:13px;color:#B45309;">${escapeHtml(rep.hazard_type)}</div>
              <div style="font-size:11px;color:#475569;">${escapeHtml(rep.area)}, ${escapeHtml(rep.district)}</div>
              <p style="font-size:12px;margin:4px 0 0;">${escapeHtml(rep.description)}</p>
              ${imgHtml}
              <div style="font-size:11px;color:#64748B;margin-top:4px;">Reported by ${escapeHtml(
                rep.reporter_name
              )}</div>
            </div>`
          )
          .addTo(group);
      });
    }

    // 4. Safe Green Route vs Risky Red Dashed Route
    if (routeData?.risky_route?.coordinates?.length) {
      L.polyline(routeData.risky_route.coordinates, {
        color: '#DC2626',
        weight: 5,
        opacity: 0.9,
        dashArray: '10, 8',
      })
        .bindPopup(
          `<strong>${escapeHtml(routeData.risky_route.name)}</strong><br/>Safety Score: ${
            routeData.risky_route.safety_score
          }/100<br/>Nearby Landslides: ${routeData.risky_route.nearby_landslides}`
        )
        .addTo(group);
    }

    if (routeData?.safe_route?.coordinates?.length) {
      L.polyline(routeData.safe_route.coordinates, {
        color: '#16A34A',
        weight: 6,
        opacity: 0.95,
      })
        .bindPopup(
          `<strong>${escapeHtml(routeData.safe_route.name)}</strong><br/>Safety Score: ${
            routeData.safe_route.safety_score
          }/100<br/>Distance: ${routeData.safe_route.distance_km} km`
        )
        .addTo(group);

      const startPt = routeData.safe_route.coordinates[0];
      const endPt = routeData.safe_route.coordinates[routeData.safe_route.coordinates.length - 1];

      const endBadge = (label, bg) =>
        L.divIcon({
          className: 'js-route-endpoint',
          html: `<div style="background:${bg};color:white;font-size:11px;font-weight:700;padding:2px 7px;border-radius:9999px;border:2px solid white;box-shadow:0 2px 6px rgba(0,0,0,0.35);white-space:nowrap;">${label}</div>`,
          iconSize: [60, 22],
          iconAnchor: [30, 11],
        });

      L.marker(startPt, { icon: endBadge('Origin', '#0B3D2E') }).addTo(group);
      L.marker(endPt, { icon: endBadge('Destination', '#16A34A') }).addTo(group);
    }
  }, [prediction, slides, areas, reports, routeData, showSlides, showZones, showReports]);

  // Invalidate Leaflet size on expand toggle
  useEffect(() => {
    const timer = setTimeout(() => {
      mapRef.current?.invalidateSize();
    }, 180);
    return () => clearTimeout(timer);
  }, [expanded]);

  const handleRecenter = () => {
    if (mapRef.current && prediction?.latitude && prediction?.longitude) {
      mapRef.current.flyTo([prediction.latitude, prediction.longitude], 10, { duration: 0.7 });
    }
  };

  return (
    <div
      className={`bg-white rounded-2xl shadow-card border border-slate-100 overflow-hidden flex flex-col ${
        expanded ? 'fixed inset-4 z-50' : ''
      }`}
    >
      {/* Card Top Header */}
      <div className="bg-[#152923] text-white px-4 py-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 shrink-0" />
          <h2 className="text-sm sm:text-base font-semibold truncate">Landslide Risk Map</h2>
          {prediction && (
            <span className="hidden sm:inline text-xs text-emerald-200/80 truncate">
              • {prediction.area}, {prediction.district}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleRecenter}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-emerald-100 transition"
            title="Center on Selected Area"
          >
            <Navigation className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-emerald-100 transition"
            title={expanded ? 'Exit Fullscreen' : 'Expand Map'}
          >
            {expanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Map Viewport + Floating Legend */}
      <div className={`relative w-full ${expanded ? 'flex-1' : heightClass}`}>
        <div ref={containerRef} className="w-full h-full" />

        {/* Top-right Dark Translucent Legend & Layer Controls */}
        <div className="absolute top-3 right-3 z-[400] bg-slate-950/85 backdrop-blur-md text-white rounded-xl p-3 border border-white/15 shadow-xl w-44 text-xs space-y-2.5">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded bg-red-600 inline-block" />
              <span>Critical / High Risk</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded bg-orange-500 inline-block" />
              <span>Medium Risk Zone</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded bg-amber-400 inline-block" />
              <span>Community Hazard</span>
            </div>
          </div>

          <div className="border-t border-white/15 pt-2 space-y-1">
            <div className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-slate-300 font-semibold mb-1">
              <Layers className="w-3 h-3" />
              <span>Layers</span>
            </div>
            {[
              { id: 'satellite', label: 'Satellite Imagery' },
              { id: 'terrain', label: 'Terrain Relief' },
              { id: 'osm', label: 'Road Network' },
            ].map((layer) => (
              <label key={layer.id} className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="js_map_base"
                  checked={baseStyle === layer.id}
                  onChange={() => setBaseStyle(layer.id)}
                  className="accent-emerald-400"
                />
                <span>{layer.label}</span>
              </label>
            ))}

            <label className="flex items-center gap-2 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={showSlides}
                onChange={(e) => setShowSlides(e.target.checked)}
                className="accent-emerald-400"
              />
              <span>GSI Slide Markers</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={showZones}
                onChange={(e) => setShowZones(e.target.checked)}
                className="accent-emerald-400"
              />
              <span>Hazard Buffers</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={showReports}
                onChange={(e) => setShowReports(e.target.checked)}
                className="accent-emerald-400"
              />
              <span>Citizen Reports</span>
            </label>
          </div>
        </div>

        {/* Bottom Safe Route Floating Pill (when route active) */}
        {routeData && (
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-[400] bg-white/95 backdrop-blur-md border border-emerald-200 rounded-xl px-4 py-2 shadow-xl flex items-center gap-3 max-w-[92%]">
            <div className="w-8 h-8 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <RouteIcon className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-900 truncate">
                {routeData.safe_route.name} • Safety {routeData.route_safety_score}/100
              </div>
              <div className="text-[11px] text-slate-600 truncate">
                Green: {routeData.safe_route.distance_km} km ({routeData.safe_route.nearby_landslides}{' '}
                slides) vs Red Dashed: {routeData.risky_route.nearby_landslides} slides
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
