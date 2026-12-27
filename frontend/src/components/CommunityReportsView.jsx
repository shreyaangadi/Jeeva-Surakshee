import React, { useState } from 'react';
import { Camera, CheckCircle2, MapPin, PlusCircle, ShieldAlert } from 'lucide-react';
import { reportApi, resolveAssetUrl } from '../api/client.js';

export default function CommunityReportsView({
  reports = [],
  user,
  onOpenReportModal,
  onShowOnMap,
  onReportUpdated,
}) {
  const [verifyingId, setVerifyingId] = useState(null);

  const handleVerify = async (reportId) => {
    setVerifyingId(reportId);
    try {
      await reportApi.verifyReport(reportId, 'Verified');
      if (onReportUpdated) onReportUpdated();
    } finally {
      setVerifyingId(null);
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6 space-y-5">
      <div className="bg-white rounded-2xl shadow-card border border-slate-100 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900">
            Community Road Crack &amp; Hazard Feed
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Crowdsourced early signs of road subsidence, surface cracks, rockfalls, and water
            seepage along hill highways.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenReportModal}
          className="inline-flex items-center gap-2 bg-[#DC2626] hover:bg-red-700 text-white text-sm font-semibold px-4 py-2.5 rounded-xl shadow transition shrink-0"
        >
          <PlusCircle className="w-4 h-4" />
          <span>Submit New Crack Report</span>
        </button>
      </div>

      {reports.length === 0 ? (
        <div className="bg-white rounded-2xl shadow-card border border-slate-100 p-10 text-center text-sm text-slate-500">
          No community reports found in database yet. Click <strong>Submit New Crack Report</strong>{' '}
          to file the first report.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {reports.map((rep) => (
            <div
              key={rep.id}
              className="bg-white rounded-2xl shadow-card border border-slate-100 overflow-hidden flex flex-col"
            >
              {rep.image_path ? (
                <img
                  src={resolveAssetUrl(rep.image_path)}
                  alt={rep.hazard_type}
                  className="w-full h-44 object-cover border-b border-slate-100"
                />
              ) : (
                <div className="w-full h-36 bg-gradient-to-br from-amber-50 to-orange-100/60 border-b border-slate-100 flex flex-col items-center justify-center text-amber-800 gap-1">
                  <Camera className="w-7 h-7 opacity-70" />
                  <span className="text-xs font-medium">Field Telemetry Report</span>
                </div>
              )}

              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900">
                      <ShieldAlert className="w-3.5 h-3.5" />
                      {rep.hazard_type}
                    </span>
                    <span
                      className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                        rep.status === 'Verified'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {rep.status}
                    </span>
                  </div>

                  <h3 className="text-sm font-bold text-slate-900">
                    {rep.area}, {rep.district}
                  </h3>
                  <p className="text-xs text-slate-600 mt-1 line-clamp-3">{rep.description}</p>
                </div>

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px] text-slate-500">
                  <div>
                    <span className="font-semibold text-slate-700">{rep.reporter_name}</span>
                    <div>{new Date(rep.created_at).toLocaleString()}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    {user && rep.status !== 'Verified' && (
                      <button
                        type="button"
                        onClick={() => handleVerify(rep.id)}
                        disabled={verifyingId === rep.id}
                        className="inline-flex items-center gap-1 text-sky-700 hover:text-sky-900 font-bold"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{verifyingId === rep.id ? 'Saving...' : 'Verify'}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onShowOnMap(rep.latitude, rep.longitude)}
                      className="inline-flex items-center gap-1 text-emerald-700 hover:text-emerald-900 font-bold"
                    >
                      <MapPin className="w-3.5 h-3.5" />
                      <span>View Map</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
