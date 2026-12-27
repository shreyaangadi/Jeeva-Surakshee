import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Cpu,
  LogOut,
  MapPin,
  Phone,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';
import { authApi, locationsApi, mlApi } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function AuthView({
  states = [],
  defaultState,
  defaultDistrict,
  defaultArea,
  onDone,
}) {
  const { user, login, register, logout } = useAuth();
  const [mode, setMode] = useState('login');

  const [stateOptions, setStateOptions] = useState(states);
  const [districtOptions, setDistrictOptions] = useState([]);
  const [areaOptions, setAreaOptions] = useState([]);

  const [form, setForm] = useState({
    full_name: '',
    email: '',
    phone_number: '',
    password: '',
    state: defaultState || '',
    district: defaultDistrict || '',
    area: defaultArea || '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [verifiedProfile, setVerifiedProfile] = useState(null);
  const [retrainMsg, setRetrainMsg] = useState('');

  useEffect(() => {
    setForm((prev) => ({
      ...prev,
      state: prev.state || defaultState || states[0] || '',
      district: prev.district || defaultDistrict || '',
      area: prev.area || defaultArea || '',
    }));
    if (states.length) {
      setStateOptions(states);
    } else {
      locationsApi
        .getStates()
        .then((res) => setStateOptions(res))
        .catch(() => {});
    }
  }, [states, defaultState, defaultDistrict, defaultArea]);

  useEffect(() => {
    if (mode !== 'register' || !form.state) return;
    locationsApi
      .getDistricts(form.state)
      .then((res) => {
        setDistrictOptions(res);
        if (res.length && !res.includes(form.district)) {
          setForm((prev) => ({ ...prev, district: res[0] }));
        }
      })
      .catch(() => {});
  }, [mode, form.state]);

  useEffect(() => {
    if (mode !== 'register' || !form.state || !form.district) return;
    locationsApi
      .getAreas(form.state, form.district)
      .then((res) => {
        setAreaOptions(res);
        if (res.length && !form.area) {
          setForm((prev) => ({ ...prev, area: res[0].area }));
        }
      })
      .catch(() => {});
  }, [mode, form.state, form.district]);

  useEffect(() => {
    if (user) {
      authApi
        .me()
        .then((p) => setVerifiedProfile(p))
        .catch(() => {});
    } else {
      setVerifiedProfile(null);
    }
  }, [user]);

  const handleChange = (k, v) => setForm((prev) => ({ ...prev, [k]: v }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      if (mode === 'login') {
        await login(form.email, form.password);
      } else {
        if (!form.state.trim() || !form.district.trim() || !form.area.trim()) {
          setError('State, District, and Area / Locality are required.');
          setSubmitting(false);
          return;
        }
        await register(form);
      }
      if (onDone) onDone();
    } catch (err) {
      setError(err.response?.data?.detail || 'Authentication failed. Check credentials and backend.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRetrain = async () => {
    setRetrainMsg('Training XGBoost & Random Forest on local datasets...');
    try {
      const res = await mlApi.retrain();
      setRetrainMsg(
        `Models retrained successfully (XGB Accuracy: ${(
          (res.metrics?.xgboost?.accuracy || 0) * 100
        ).toFixed(1)}%).`
      );
    } catch (err) {
      setRetrainMsg(err.response?.data?.detail || 'Model retraining failed.');
    }
  };

  if (user) {
    const profile = verifiedProfile || user;
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
        <div className="bg-white rounded-2xl shadow-card border border-slate-100 overflow-hidden">
          <div className="bg-[#0B3D2E] text-white px-6 py-5 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-emerald-500 text-white text-lg font-extrabold flex items-center justify-center">
                {profile.full_name?.charAt(0)?.toUpperCase() || 'U'}
              </div>
              <div>
                <h2 className="text-lg font-extrabold">{profile.full_name}</h2>
                <p className="text-xs text-emerald-200">{profile.email}</p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold bg-emerald-500/20 border border-emerald-400/40 px-3 py-1 rounded-full">
              <CheckCircle2 className="w-4 h-4 text-emerald-300" />
              JWT Session Active
            </span>
          </div>

          <div className="p-6 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-[11px] font-semibold uppercase text-slate-500">
                  Registered Region
                </div>
                <div className="font-bold text-slate-900 mt-1 flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-emerald-700" />
                  <span>
                    {profile.area}, {profile.district}, {profile.state}
                  </span>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-[11px] font-semibold uppercase text-slate-500">
                  Alert Phone Number
                </div>
                <div className="font-bold text-slate-900 mt-1 flex items-center gap-1.5">
                  <Phone className="w-4 h-4 text-emerald-700" />
                  <span>{profile.phone_number}</span>
                </div>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs text-emerald-900">
                <div className="font-bold flex items-center gap-1.5">
                  <Cpu className="w-4 h-4" />
                  <span>Protected ML Pipeline Action (/api/ml/train)</span>
                </div>
                <p className="mt-0.5 text-emerald-800/90">
                  Re-run XGBoost &amp; Random Forest training using your authenticated JWT session.
                </p>
              </div>
              <button
                type="button"
                onClick={handleRetrain}
                className="px-4 py-2 rounded-xl bg-[#0B3D2E] hover:bg-[#0F5132] text-white text-xs font-bold shrink-0 transition"
              >
                Train / Reload Models
              </button>
            </div>

            {retrainMsg && (
              <div className="text-xs font-medium text-slate-800 bg-slate-100 border border-slate-200 rounded-xl px-3.5 py-2.5">
                {retrainMsg}
              </div>
            )}

            <div className="flex items-center justify-between pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={onDone}
                className="text-xs font-semibold text-emerald-700 hover:underline"
              >
                &larr; Return to Live Dashboard
              </button>
              <button
                type="button"
                onClick={logout}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold transition"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-lg mx-auto px-4 sm:px-6 py-8">
      <div className="bg-white rounded-2xl shadow-card border border-slate-200 overflow-hidden">
        <div className="bg-[#0B3D2E] text-white px-6 py-5">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-6 h-6 text-emerald-300" />
            <div>
              <h2 className="text-lg font-extrabold">
                {mode === 'login' ? 'Sign In to Jeeva Surakshee' : 'Create Protected Account'}
              </h2>
              <p className="text-xs text-emerald-200/85">
                JWT authentication for SMS/Email regional alerts &amp; protected console routes
              </p>
            </div>
          </div>
        </div>

        <div className="px-6 pt-4 flex gap-2">
          {['login', 'register'].map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => {
                setMode(tab);
                setError('');
              }}
              className={`flex-1 py-2.5 text-xs font-bold rounded-xl transition ${
                mode === tab
                  ? 'bg-emerald-50 text-[#0B3D2E] border border-emerald-200'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              {tab === 'login' ? 'Login' : 'Registration'}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-3.5">
          {mode === 'register' && (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={form.full_name}
                  onChange={(e) => handleChange('full_name', e.target.value)}
                  placeholder="Enter full name"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Phone Number
                </label>
                <input
                  type="tel"
                  required
                  value={form.phone_number}
                  onChange={(e) => handleChange('phone_number', e.target.value)}
                  placeholder="+91XXXXXXXXXX"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Email</label>
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => handleChange('email', e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Password</label>
            <input
              type="password"
              required
              minLength={6}
              value={form.password}
              onChange={(e) => handleChange('password', e.target.value)}
              placeholder="Minimum 6 characters"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>

          {mode === 'register' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">State</label>
                {stateOptions.length > 0 ? (
                  <select
                    required
                    value={form.state}
                    onChange={(e) => handleChange('state', e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs bg-slate-50"
                  >
                    {stateOptions.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    required
                    value={form.state}
                    onChange={(e) => handleChange('state', e.target.value)}
                    placeholder="State"
                    className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
                  />
                )}
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  District
                </label>
                {districtOptions.length > 0 ? (
                  <select
                    required
                    value={form.district}
                    onChange={(e) => handleChange('district', e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs bg-slate-50"
                  >
                    {districtOptions.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    required
                    value={form.district}
                    onChange={(e) => handleChange('district', e.target.value)}
                    placeholder="District"
                    className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
                  />
                )}
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Area / Locality
                </label>
                <input
                  type="text"
                  list="authview-area-options"
                  required
                  value={form.area}
                  onChange={(e) => handleChange('area', e.target.value)}
                  placeholder="Area / Road"
                  className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
                />
                <datalist id="authview-area-options">
                  {areaOptions.map((item) => (
                    <option key={item.area} value={item.area} />
                  ))}
                </datalist>
              </div>
            </div>
          )}

          {error && (
            <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 bg-[#0B3D2E] hover:bg-[#0F5132] text-white font-bold text-sm py-2.5 rounded-xl shadow transition disabled:opacity-60"
          >
            <UserIcon className="w-4 h-4" />
            <span>
              {submitting
                ? 'Submitting...'
                : mode === 'login'
                ? 'Sign In'
                : 'Create Account & Sign In'}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
}
