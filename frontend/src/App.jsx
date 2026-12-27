import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, Mountain } from 'lucide-react';
import { alertApi, locationsApi, reportApi, riskApi } from './api/client.js';
import { useAuth } from './context/AuthContext.jsx';
import AboutView from './components/AboutView.jsx';
import AlertCenterView from './components/AlertCenterView.jsx';
import AuthModal from './components/AuthModal.jsx';
import AuthView from './components/AuthView.jsx';
import CommunityReportsView from './components/CommunityReportsView.jsx';
import {
  CommunityReportsCard,
  LiveSensorTable,
  RecentAlertsCard,
  RiskExplainabilityCard,
  RiskTrendChart,
  SatelliteViewerCard,
} from './components/DashboardPanels.jsx';
import HeroSection from './components/HeroSection.jsx';
import KpiCards from './components/KpiCards.jsx';
import LandslideMap from './components/LandslideMap.jsx';
import LocationSelector from './components/LocationSelector.jsx';
import LiveMonitoringView from './components/LiveMonitoringView.jsx';
import Navbar from './components/Navbar.jsx';
import ReportCrackModal from './components/ReportCrackModal.jsx';
import RiskAnalysisView from './components/RiskAnalysisView.jsx';
import RoutePlannerView from './components/RoutePlannerView.jsx';

export default function App() {
  const { user, logout } = useAuth();

  const [activeTab, setActiveTab] = useState('home');
  const [health, setHealth] = useState(null);

  const [states, setStates] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [areas, setAreas] = useState([]);

  const [selectedState, setSelectedState] = useState('');
  const [selectedDistrict, setSelectedDistrict] = useState('');
  const [selectedArea, setSelectedArea] = useState('');

  const [prediction, setPrediction] = useState(null);
  const [dashboardSummary, setDashboardSummary] = useState(null);
  const [slides, setSlides] = useState([]);
  const [reports, setReports] = useState([]);
  const [alerts, setAlerts] = useState([]);

  const [mapSelectMode, setMapSelectMode] = useState(false);
  const [focusCoord, setFocusCoord] = useState(null);

  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const [loadingTelemetry, setLoadingTelemetry] = useState(false);
  const [booting, setBooting] = useState(true);
  const [backendError, setBackendError] = useState('');
  const [triggeringAlert, setTriggeringAlert] = useState(false);
  const [toast, setToast] = useState('');

  const mapSectionRef = useRef(null);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 4500);
  };

  const loadReportsAndAlerts = useCallback(async () => {
    try {
      const [repList, alertList] = await Promise.all([
        reportApi.listReports({ limit: 80 }),
        alertApi.getLogs({ limit: 80 }),
      ]);
      setReports(repList);
      setAlerts(alertList);
    } catch {
      // Handled gracefully when backend is offline or starting up
    }
  }, []);

  const loadDashboardForLocation = useCallback(
    async (st, dist, ar) => {
      setLoadingTelemetry(true);
      try {
        const [summaryData, slideData] = await Promise.all([
          riskApi.getDashboardSummary({
            ...(st ? { state: st } : {}),
            ...(dist ? { district: dist } : {}),
            ...(ar ? { area: ar } : {}),
          }),
          locationsApi.getSlides(st, dist, 350),
        ]);
        setDashboardSummary(summaryData);
        setPrediction(summaryData.selected_prediction);
        setSlides(slideData);
        setFocusCoord(null);
      } catch (err) {
        if (err.response?.data?.detail) {
          showToast(err.response.data.detail);
        }
      } finally {
        setLoadingTelemetry(false);
      }
    },
    []
  );

  const bootstrapApp = useCallback(async () => {
    setBooting(true);
    setBackendError('');
    try {
      const h = await locationsApi.health();
      setHealth(h);

      await loadReportsAndAlerts();

      if (!h.index_ready && !h.ml_ready) {
        setBackendError(
          h.error || 'Datasets are not indexed yet. Ensure files exist in /datasets and restart backend.'
        );
        return;
      }

      const stateList = await locationsApi.getStates();
      setStates(stateList);
      if (!stateList.length) {
        setBackendError('No states loaded from /api/locations/states.');
        return;
      }

      const initialState = stateList.includes('Karnataka')
        ? 'Karnataka'
        : stateList.includes('Uttarakhand')
        ? 'Uttarakhand'
        : stateList[0];
      setSelectedState(initialState);

      const distList = await locationsApi.getDistricts(initialState);
      setDistricts(distList);
      const preferredDist =
        distList.find((d) => ['Chikkamagaluru', 'Kodagu', 'Uttara Kannada', 'Chamoli'].includes(d)) ||
        distList[0] ||
        '';
      setSelectedDistrict(preferredDist);

      const areaList = await locationsApi.getAreas(initialState, preferredDist);
      const initialArea = areaList[0]?.area || '';
      setAreas(areaList);
      setSelectedArea(initialArea);

      await loadDashboardForLocation(initialState, preferredDist, initialArea);
    } catch (err) {
      const detail =
        err.response?.data?.detail ||
        'Cannot connect to FastAPI backend on port 8000. Run start_app.bat or uvicorn backend.main:app --host 0.0.0.0 --port 8000.';
      setBackendError(detail);
    } finally {
      setBooting(false);
    }
  }, [loadDashboardForLocation, loadReportsAndAlerts]);

  useEffect(() => {
    bootstrapApp();
  }, [bootstrapApp]);

  const handleStateChange = async (newState) => {
    setSelectedState(newState);
    try {
      const distList = await locationsApi.getDistricts(newState);
      const nextDist = distList[0] || '';
      setDistricts(distList);
      setSelectedDistrict(nextDist);

      const areaList = await locationsApi.getAreas(newState, nextDist);
      const nextArea = areaList[0]?.area || '';
      setAreas(areaList);
      setSelectedArea(nextArea);

      await loadDashboardForLocation(newState, nextDist, nextArea);
    } catch {
      showToast('Failed to load districts for selected state.');
    }
  };

  const handleDistrictChange = async (newDist) => {
    setSelectedDistrict(newDist);
    try {
      const areaList = await locationsApi.getAreas(selectedState, newDist);
      const nextArea = areaList[0]?.area || '';
      setAreas(areaList);
      setSelectedArea(nextArea);

      await loadDashboardForLocation(selectedState, newDist, nextArea);
    } catch {
      showToast('Failed to load areas for selected district.');
    }
  };

  const handleAreaChange = async (newArea) => {
    setSelectedArea(newArea);
    await loadDashboardForLocation(selectedState, selectedDistrict, newArea);
  };

  const predictForCoordinates = async (lat, lon) => {
    setLoadingTelemetry(true);
    try {
      const pred = await riskApi.predict({ lat, lon });
      setPrediction(pred);
      setFocusCoord({ lat, lon });
      if (pred.state) setSelectedState(pred.state);
      if (pred.district) setSelectedDistrict(pred.district);
      if (pred.area) setSelectedArea(pred.area);
      const slideData = await locationsApi.getSlides(pred.state, pred.district, 350);
      setSlides(slideData);
      if (pred.auto_alert_triggered) {
        showToast(`High risk (${pred.final_risk}%) triggered early warning alerts.`);
        loadReportsAndAlerts();
      }
    } catch {
      showToast('Failed to predict risk for selected coordinates.');
    } finally {
      setLoadingTelemetry(false);
    }
  };

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      showToast('Geolocation is not supported by your browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        predictForCoordinates(pos.coords.latitude, pos.coords.longitude);
        showToast('Updated landslide risk prediction using your GPS coordinates.');
      },
      () => showToast('GPS permission denied. Please pick a location from dropdowns or map.')
    );
  };

  const handleMapPick = (lat, lon) => {
    setMapSelectMode(false);
    predictForCoordinates(lat, lon);
  };

  const handleTriggerAlertNow = async () => {
    if (!prediction) return;
    setTriggeringAlert(true);
    try {
      await alertApi.trigger({
        state: prediction.state,
        district: prediction.district,
        area: prediction.area,
        risk_percentage: prediction.final_risk,
        soil_moisture: prediction.soil_moisture_pct,
        rainfall: prediction.weekly_rainfall_mm,
        recipient_name: user?.full_name || `${prediction.district} DDMA`,
        recipient_phone: user?.phone_number || '+911077000108',
        recipient_email: user?.email || 'alerts@jeevasurakshee.local',
        force: true,
      });
      await loadReportsAndAlerts();
      showToast(`Alert SMS & Email dispatched for ${prediction.area}.`);
    } catch (err) {
      showToast(err.response?.data?.detail || 'Alert dispatch failed.');
    } finally {
      setTriggeringAlert(false);
    }
  };

  const handleFocusMap = (lat, lon) => {
    setActiveTab('home');
    setFocusCoord({ lat, lon });
    setTimeout(() => {
      mapSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 100);
  };

  const scrollToMap = () => {
    setActiveTab('home');
    setTimeout(() => {
      mapSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  };

  const handleTabSelect = (tabId) => {
    setActiveTab(tabId);
    if (tabId === 'home') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F2F5F4]">
      <Navbar
        activeTab={activeTab}
        onSelectTab={handleTabSelect}
        onOpenReportModal={() => setReportModalOpen(true)}
        onOpenAuthModal={() => setActiveTab('auth')}
        user={user}
        onLogout={logout}
        alertCount={alerts.length}
      />

      {/* Backend Connection / Dataset Setup Banner */}
      {(backendError || (health && !health.ml_ready)) && (
        <div className="bg-red-50 border-b border-red-200 px-4 py-2.5 text-xs text-red-900">
          <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
              <span>
                <strong>Backend API Issue:</strong>{' '}
                {backendError ||
                  health?.error ||
                  'Datasets or ML models are missing. Run start_app.bat or uvicorn backend.main:app --host 0.0.0.0 --port 8000.'}
              </span>
            </div>
            <button
              type="button"
              onClick={bootstrapApp}
              className="px-3 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white font-semibold transition shrink-0"
            >
              Retry Connection
            </button>
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 bg-[#0B3D2E] text-white text-xs font-semibold px-4 py-3 rounded-xl shadow-2xl border border-emerald-500/40 max-w-sm">
          {toast}
        </div>
      )}

      <main className="flex-1">
        {activeTab === 'home' && (
          <>
            <HeroSection
              onViewLiveMap={scrollToMap}
              onAnalyzeRisk={() => setActiveTab('analysis')}
              onReportDanger={() => setReportModalOpen(true)}
              selectedDistrict={selectedDistrict}
              selectedState={selectedState}
            />

            <KpiCards
              prediction={prediction}
              loading={loadingTelemetry}
              booting={booting}
              backendError={backendError}
            />

            <LocationSelector
              states={states}
              districts={districts}
              areas={areas}
              selectedState={selectedState}
              selectedDistrict={selectedDistrict}
              selectedArea={selectedArea}
              onChangeState={handleStateChange}
              onChangeDistrict={handleDistrictChange}
              onChangeArea={handleAreaChange}
              onUseGps={handleUseGps}
              mapSelectMode={mapSelectMode}
              onToggleMapSelect={() => setMapSelectMode((v) => !v)}
              onRefresh={() =>
                loadDashboardForLocation(selectedState, selectedDistrict, selectedArea)
              }
              loading={loadingTelemetry}
              booting={booting}
              backendError={backendError}
            />

            {/* Main Dashboard Bento Grid Matching Reference Layout */}
            <section
              ref={mapSectionRef}
              className="max-w-[1440px] mx-auto px-4 sm:px-6 py-5 space-y-5"
            >
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                {/* Left Column: Large Interactive Leaflet Map + Bottom Trend & Satellite Row */}
                <div className="lg:col-span-6 space-y-5">
                  <LandslideMap
                    prediction={prediction}
                    slides={slides}
                    areas={areas}
                    reports={reports}
                    focusCoord={focusCoord}
                    mapSelectMode={mapSelectMode}
                    onMapPick={handleMapPick}
                    heightClass="h-[465px]"
                  />

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <RiskTrendChart trend={dashboardSummary?.risk_trend_7d} />
                    <SatelliteViewerCard
                      passes={dashboardSummary?.satellite_passes}
                      prediction={prediction}
                    />
                  </div>
                </div>

                {/* Middle Column: Recent Alerts + Live Sensor & Telemetry Table */}
                <div className="lg:col-span-3 space-y-5">
                  <RecentAlertsCard
                    alerts={alerts}
                    onViewAll={() => setActiveTab('alerts')}
                  />
                  <LiveSensorTable
                    rows={dashboardSummary?.live_monitoring_rows || []}
                    onSelectRow={(row) => {
                      setSelectedState(row.state);
                      setSelectedDistrict(row.district);
                      setSelectedArea(row.area);
                      loadDashboardForLocation(row.state, row.district, row.area);
                    }}
                  />
                </div>

                {/* Right Column: AI Risk & Explainability + Community Danger Reports */}
                <div className="lg:col-span-3 space-y-5">
                  <RiskExplainabilityCard
                    prediction={prediction}
                    onTriggerAlert={handleTriggerAlertNow}
                    triggeringAlert={triggeringAlert}
                  />
                  <CommunityReportsCard
                    reports={reports}
                    onFocusMap={handleFocusMap}
                    onViewAll={() => setActiveTab('reports')}
                  />
                </div>
              </div>
            </section>
          </>
        )}

        {activeTab === 'monitoring' && <LiveMonitoringView />}

        {activeTab === 'routes' && (
          <RoutePlannerView
            areas={areas}
            slides={slides}
            reports={reports}
            prediction={prediction}
          />
        )}

        {activeTab === 'analysis' && (
          <RiskAnalysisView
            prediction={prediction}
            modelMetrics={dashboardSummary?.model_metrics}
            onPredictionUpdate={(nextPred) => setPrediction(nextPred)}
          />
        )}

        {activeTab === 'reports' && (
          <CommunityReportsView
            reports={reports}
            user={user}
            onOpenReportModal={() => setReportModalOpen(true)}
            onShowOnMap={handleFocusMap}
            onReportUpdated={loadReportsAndAlerts}
          />
        )}

        {activeTab === 'alerts' && (
          <AlertCenterView
            alerts={alerts}
            prediction={prediction}
            user={user}
            onRefresh={loadReportsAndAlerts}
            onAlertsTriggered={loadReportsAndAlerts}
          />
        )}

        {activeTab === 'auth' && (
          <AuthView
            states={states}
            defaultState={selectedState}
            defaultDistrict={selectedDistrict}
            defaultArea={selectedArea}
            onDone={() => setActiveTab('home')}
          />
        )}

        {activeTab === 'about' && <AboutView />}
      </main>

      {/* Dark Forest-Green Footer */}
      <footer className="bg-[#0B3D2E] text-emerald-100/80 border-t border-emerald-900 mt-8">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-white font-semibold">
            <Mountain className="w-4 h-4 text-emerald-300" />
            <span>Jeeva Surakshee</span>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            {['home', 'monitoring', 'routes', 'analysis', 'reports', 'alerts', 'about'].map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => handleTabSelect(t)}
                className="capitalize hover:text-white transition"
              >
                {t}
              </button>
            ))}
          </div>
          <div className="text-[11px] text-emerald-200/70">
            &copy; {new Date().getFullYear()} Jeeva Surakshee. Safer Roads Through AI.
          </div>
        </div>
      </footer>

      <ReportCrackModal
        isOpen={reportModalOpen}
        onClose={() => setReportModalOpen(false)}
        onSubmitted={() => {
          loadReportsAndAlerts();
          showToast('Hazard report uploaded and added to the live map.');
        }}
        user={user}
        defaultState={selectedState}
        defaultDistrict={selectedDistrict}
        defaultArea={selectedArea}
        defaultLat={prediction?.latitude}
        defaultLon={prediction?.longitude}
      />

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        states={states}
        defaultState={selectedState}
        defaultDistrict={selectedDistrict}
        defaultArea={selectedArea}
      />
    </div>
  );
}
