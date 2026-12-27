import React from 'react';
import { Activity, AlertTriangle, Map, ShieldCheck } from 'lucide-react';

export default function HeroSection({
  onViewLiveMap,
  onAnalyzeRisk,
  onReportDanger,
  selectedDistrict,
  selectedState,
}) {
  return (
    <section className="relative overflow-hidden bg-[#0A2E23] text-white">
      {/* High-resolution mountain hill-road landslide SVG panorama background */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1600 440"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 w-full h-full object-cover opacity-85 pointer-events-none"
      >
        <defs>
          <linearGradient id="skyGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#1B3B36" />
            <stop offset="55%" stopColor="#2A4D45" />
            <stop offset="100%" stopColor="#0E241E" />
          </linearGradient>
          <linearGradient id="ridgeBack" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#184234" />
            <stop offset="100%" stopColor="#0C261D" />
          </linearGradient>
          <linearGradient id="ridgeFront" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#1E523D" />
            <stop offset="100%" stopColor="#0B2D21" />
          </linearGradient>
          <linearGradient id="landslideScar" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#A67C52" />
            <stop offset="45%" stopColor="#7C5836" />
            <stop offset="100%" stopColor="#4A3420" />
          </linearGradient>
          <linearGradient id="mistGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="rgba(226, 242, 236, 0.20)" />
            <stop offset="100%" stopColor="rgba(226, 242, 236, 0.0)" />
          </linearGradient>
        </defs>

        <rect width="1600" height="440" fill="url(#skyGrad)" />

        {/* Distant mountain silhouette */}
        <path
          d="M0,210 L180,140 L370,195 L560,115 L770,175 L960,85 L1180,155 L1410,95 L1600,150 L1600,440 L0,440 Z"
          fill="#133329"
        />

        {/* Mist band */}
        <rect x="0" y="95" width="1600" height="120" fill="url(#mistGrad)" />

        {/* Mid forested hill range */}
        <path
          d="M0,255 Q240,185 480,235 T960,205 T1440,190 L1600,220 L1600,440 L0,440 Z"
          fill="url(#ridgeBack)"
        />

        {/* Foreground forested slope */}
        <path
          d="M0,310 Q280,245 580,295 T1160,245 T1600,275 L1600,440 L0,440 Z"
          fill="url(#ridgeFront)"
        />

        {/* Exposed hillside landslide scar & debris fan on right side (matching reference image) */}
        <path
          d="M1040,145 C1090,155 1135,195 1190,245 C1245,295 1300,340 1375,380 L1180,395 C1110,335 1070,275 1015,215 Z"
          fill="url(#landslideScar)"
          opacity="0.92"
        />
        <path
          d="M1065,170 C1105,195 1155,250 1230,315 L1195,330 C1130,270 1085,220 1045,185 Z"
          fill="#C29A6B"
          opacity="0.55"
        />

        {/* Hill road contour curve */}
        <path
          d="M720,430 Q950,350 1160,365 T1600,345"
          fill="none"
          stroke="#273632"
          strokeWidth="16"
          opacity="0.85"
        />
        <path
          d="M720,430 Q950,350 1160,365 T1600,345"
          fill="none"
          stroke="#CBD5E1"
          strokeWidth="2"
          strokeDasharray="10 10"
          opacity="0.6"
        />
      </svg>

      {/* Dark left-to-right overlay */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(90deg, rgba(6, 29, 22, 0.94) 0%, rgba(8, 40, 30, 0.78) 52%, rgba(8, 40, 30, 0.42) 100%)',
        }}
      />

      <div className="relative max-w-[1440px] mx-auto px-4 sm:px-6 pt-10 pb-16 sm:pt-12 sm:pb-20">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-8">
          {/* Left Hero Copy & CTA Buttons */}
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-200 text-xs font-semibold mb-4">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>
                Active Monitoring: {selectedDistrict || 'Hill Corridors'}
                {selectedState ? `, ${selectedState}` : ''}
              </span>
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-extrabold tracking-tight leading-[1.12] text-white">
              Jeeva Surakshee
              <span className="block text-emerald-300 text-2xl sm:text-3xl lg:text-[34px] mt-1 font-bold">
                Landslide Detection &amp; Early Warning System
              </span>
            </h1>

            <p className="mt-3.5 text-sm sm:text-base text-slate-200/90 max-w-xl leading-relaxed">
              Protecting Travelers and Communities Through AI-Powered Landslide Monitoring using
              XGBoost, Random Forest, IMD rainfall telemetry, soil saturation sensors, and GSI
              geospatial inventories.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onViewLiveMap}
                className="inline-flex items-center gap-2 bg-[#16A34A] hover:bg-emerald-600 text-white font-semibold text-sm px-5 py-2.5 rounded-lg shadow-lg shadow-emerald-950/40 transition"
              >
                <Map className="w-4 h-4" />
                <span>View Live Map</span>
              </button>

              <button
                type="button"
                onClick={onAnalyzeRisk}
                className="inline-flex items-center gap-2 bg-slate-900/75 hover:bg-slate-900 border border-white/25 text-white font-semibold text-sm px-5 py-2.5 rounded-lg backdrop-blur-sm transition"
              >
                <Activity className="w-4 h-4 text-emerald-300" />
                <span>Analyze Risk</span>
              </button>

              <button
                type="button"
                onClick={onReportDanger}
                className="inline-flex items-center gap-2 bg-[#DC2626] hover:bg-red-700 text-white font-semibold text-sm px-5 py-2.5 rounded-lg shadow-lg shadow-red-950/40 transition"
              >
                <AlertTriangle className="w-4 h-4" />
                <span>Report Danger</span>
              </button>
            </div>
          </div>

          {/* Right Glassmorphic Status Card */}
          <div className="lg:self-end">
            <div className="inline-flex items-center gap-4 bg-slate-950/65 backdrop-blur-md border border-white/15 rounded-2xl px-5 py-4 shadow-2xl">
              <div className="w-11 h-11 rounded-full bg-emerald-500 flex items-center justify-center shadow-lg shadow-emerald-900/50 shrink-0">
                <ShieldCheck className="w-6 h-6 text-white" />
              </div>
              <div>
                <div className="text-sm sm:text-base font-bold text-white">Real-Time Monitoring</div>
                <div className="text-xs sm:text-sm text-emerald-200/90">
                  Safer Roads Through AI
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
