import React, { useEffect, useState } from 'react';
import { BellRing, ChevronDown, ChevronUp, Mail, MessageSquare, RefreshCw, Send } from 'lucide-react';
import { alertApi } from '../api/client.js';

const STATUS_BADGE = {
  SENT: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  SIMULATED: 'bg-sky-100 text-sky-800 border-sky-200',
  FAILED: 'bg-red-100 text-red-800 border-red-200',
};

export default function AlertCenterView({
  alerts = [],
  prediction,
  user,
  onRefresh,
  onAlertsTriggered,
}) {
  const [recipientName, setRecipientName] = useState(
    user?.full_name || `${prediction?.district || 'Regional'} DDMA Desk`
  );
  const [recipientPhone, setRecipientPhone] = useState(user?.phone_number || '+911077000108');
  const [recipientEmail, setRecipientEmail] = useState(
    user?.email || 'ddma-alerts@jeevasurakshee.local'
  );
  const [riskOverride, setRiskOverride] = useState(
    Math.max(70, Math.round(prediction?.final_risk || 72))
  );
  const [expandedId, setExpandedId] = useState(null);
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (user) {
      setRecipientName(user.full_name);
      setRecipientPhone(user.phone_number);
      setRecipientEmail(user.email);
    } else if (prediction?.district) {
      setRecipientName(`${prediction.district} DDMA Desk`);
    }
    if (prediction?.final_risk !== undefined) {
      setRiskOverride(Math.round(prediction.final_risk));
    }
  }, [user, prediction?.district, prediction?.final_risk]);

  const handleDispatch = async (e) => {
    e.preventDefault();
    if (!prediction) {
      setNotice('Please wait for location telemetry to load before triggering an alert.');
      return;
    }
    setSending(true);
    setNotice('');
    try {
      const created = await alertApi.trigger({
        state: prediction.state,
        district: prediction.district,
        area: prediction.area,
        risk_percentage: Number(riskOverride),
        soil_moisture: Number(prediction.soil_moisture_pct),
        rainfall: Number(prediction.weekly_rainfall_mm),
        recipient_name: recipientName,
        recipient_phone: recipientPhone,
        recipient_email: recipientEmail,
        force: true,
      });
      setNotice(`Dispatched ${created.length} SMS/Email alert log(s) for ${prediction.area}.`);
      if (onAlertsTriggered) onAlertsTriggered();
    } catch (err) {
      setNotice(err.response?.data?.detail || 'Failed to dispatch alert.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Manual / Threshold Trigger Card */}
      <div className="bg-white rounded-2xl shadow-card border border-slate-100 p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-red-50 text-red-600 flex items-center justify-center">
              <BellRing className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">
                Early Warning Alert Center (Threshold &ge; 70%)
              </h2>
              <p className="text-xs text-slate-500">
                Automatically dispatches Twilio SMS &amp; SMTP Email notifications when Risk Score
                reaches 70%+, falling back cleanly to database-logged simulation when credentials
                are unconfigured.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 self-start"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh Logs</span>
          </button>
        </div>

        <form onSubmit={handleDispatch} className="grid grid-cols-1 md:grid-cols-5 gap-3 items-end">
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Recipient Name
            </label>
            <input
              type="text"
              value={recipientName}
              onChange={(e) => setRecipientName(e.target.value)}
              required
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Phone (SMS)
            </label>
            <input
              type="text"
              value={recipientPhone}
              onChange={(e) => setRecipientPhone(e.target.value)}
              required
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Email (SMTP)
            </label>
            <input
              type="email"
              value={recipientEmail}
              onChange={(e) => setRecipientEmail(e.target.value)}
              required
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Risk Score % ({prediction?.area || 'Corridor'})
            </label>
            <input
              type="number"
              min="0"
              max="100"
              step="0.5"
              value={riskOverride}
              onChange={(e) => setRiskOverride(e.target.value)}
              required
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
          </div>
          <button
            type="submit"
            disabled={sending}
            className="inline-flex items-center justify-center gap-1.5 bg-[#0B3D2E] hover:bg-[#0F5132] text-white font-semibold text-xs px-4 py-2.5 rounded-xl transition disabled:opacity-60"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{sending ? 'Sending...' : 'Trigger Alert Now'}</span>
          </button>
        </form>

        {notice && (
          <div className="mt-3 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2">
            {notice}
          </div>
        )}
      </div>

      {/* Live Alert Log Table */}
      <div className="bg-white rounded-2xl shadow-card border border-slate-100 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">
            Alert Dispatch History ({alerts.length} records)
          </h3>
          <span className="text-[11px] text-slate-500">Click any row to inspect alert message</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
              <tr>
                <th className="py-3 px-4">Recipient</th>
                <th className="py-3 px-4">Area</th>
                <th className="py-3 px-4">Alert Type</th>
                <th className="py-3 px-4">Risk %</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Time</th>
                <th className="py-3 px-4 text-right">Payload</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {alerts.map((log) => {
                const isOpen = expandedId === log.id;
                return (
                  <React.Fragment key={log.id}>
                    <tr
                      onClick={() => setExpandedId(isOpen ? null : log.id)}
                      className="hover:bg-slate-50/70 cursor-pointer transition"
                    >
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{log.recipient_name}</div>
                        <div className="text-[11px] text-slate-500">
                          {log.alert_type === 'SMS' ? log.recipient_phone : log.recipient_email}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-800">{log.area}</div>
                        <div className="text-[11px] text-slate-500">
                          {log.district}, {log.state}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
                          {log.alert_type === 'SMS' ? (
                            <MessageSquare className="w-3.5 h-3.5 text-emerald-700" />
                          ) : (
                            <Mail className="w-3.5 h-3.5 text-sky-700" />
                          )}
                          {log.alert_type}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-extrabold text-red-700">
                        {log.risk_percentage.toFixed(1)}%
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                            STATUS_BADGE[log.status] || STATUS_BADGE.SIMULATED
                          }`}
                        >
                          {log.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-500 whitespace-nowrap">
                        {new Date(log.created_at).toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-right text-slate-500">
                        {isOpen ? (
                          <ChevronUp className="w-4 h-4 inline" />
                        ) : (
                          <ChevronDown className="w-4 h-4 inline" />
                        )}
                      </td>
                    </tr>
                    {isOpen && (
                      <tr className="bg-slate-50/90">
                        <td colSpan={7} className="px-5 py-3">
                          <pre className="text-[11px] font-mono text-slate-700 whitespace-pre-wrap bg-white border border-slate-200 rounded-xl p-3">
                            {log.message}
                          </pre>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
