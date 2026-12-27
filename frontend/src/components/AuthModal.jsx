import React, { useEffect, useState } from 'react';
import { ShieldCheck, X } from 'lucide-react';
import { locationsApi } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function AuthModal({
  isOpen,
  onClose,
  states = [],
  defaultState,
  defaultDistrict,
  defaultArea,
}) {
  const { login, register } = useAuth();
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
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setError('');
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
  }, [isOpen, states, defaultState, defaultDistrict, defaultArea]);

  useEffect(() => {
    if (!isOpen || mode !== 'register' || !form.state) return;
    locationsApi
      .getDistricts(form.state)
      .then((res) => {
        setDistrictOptions(res);
        if (res.length && !res.includes(form.district)) {
          setForm((prev) => ({ ...prev, district: res[0] }));
        }
      })
      .catch(() => {});
  }, [isOpen, mode, form.state]);

  useEffect(() => {
    if (!isOpen || mode !== 'register' || !form.state || !form.district) return;
    locationsApi
      .getAreas(form.state, form.district)
      .then((res) => {
        setAreaOptions(res);
        if (res.length && !form.area) {
          setForm((prev) => ({ ...prev, area: res[0].area }));
        }
      })
      .catch(() => {});
  }, [isOpen, mode, form.state, form.district]);

  if (!isOpen) return null;

  const handleChange = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      if (mode === 'login') {
        await login(form.email, form.password);
      } else {
        if (!form.state.trim() || !form.district.trim() || !form.area.trim()) {
          setError('State, District, and Area / Locality are required.');
          setLoading(false);
          return;
        }
        await register(form);
      }
      onClose();
    } catch (err) {
      setError(err.response?.data?.detail || 'Authentication request failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden">
        <div className="bg-[#0B3D2E] text-white px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-300" />
            <div>
              <h3 className="text-base font-bold">
                {mode === 'login' ? 'Sign In to Jeeva Surakshee' : 'Register for Regional Alerts'}
              </h3>
              <p className="text-[11px] text-emerald-200/80">
                Receive district-targeted SMS &amp; Email warnings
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

        <div className="px-5 pt-4 flex gap-2">
          {['login', 'register'].map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => {
                setMode(tab);
                setError('');
              }}
              className={`flex-1 py-2 text-xs font-bold rounded-xl capitalize transition ${
                mode === tab
                  ? 'bg-emerald-50 text-[#0B3D2E] border border-emerald-200'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              {tab === 'login' ? 'Login' : 'Create Account'}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-3">
          {mode === 'register' && (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={form.full_name}
                  onChange={(e) => handleChange('full_name', e.target.value)}
                  placeholder="Enter your full name"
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
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">State</label>
                {stateOptions.length > 0 ? (
                  <select
                    required
                    value={form.state}
                    onChange={(e) => handleChange('state', e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-2 py-2 text-xs bg-slate-50"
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
                    className="w-full rounded-xl border border-slate-200 px-2 py-2 text-xs bg-slate-50"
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
                  list="reg-area-options"
                  required
                  value={form.area}
                  onChange={(e) => handleChange('area', e.target.value)}
                  placeholder="Area / Road"
                  className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
                />
                <datalist id="reg-area-options">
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
            disabled={loading}
            className="w-full bg-[#0B3D2E] hover:bg-[#0F5132] text-white font-bold text-sm py-2.5 rounded-xl shadow transition disabled:opacity-60"
          >
            {loading
              ? 'Authenticating...'
              : mode === 'login'
              ? 'Sign In'
              : 'Create Protected Account'}
          </button>
        </form>
      </div>
    </div>
  );
}
