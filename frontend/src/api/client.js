import axios from 'axios';

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('js_auth_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export function resolveAssetUrl(path) {
  if (!path) return null;
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  return `${API_BASE_URL}${path}`;
}

export const authApi = {
  register: (payload) => api.post('/api/auth/register', payload).then((r) => r.data),
  login: (payload) => api.post('/api/auth/login', payload).then((r) => r.data),
  me: () => api.get('/api/auth/me').then((r) => r.data),
};

export const locationsApi = {
  health: () => api.get('/api/health').then((r) => r.data),
  getStates: () => api.get('/api/locations/states').then((r) => r.data),
  getDistricts: (state) =>
    api.get('/api/locations/districts', { params: state ? { state } : {} }).then((r) => r.data),
  getAreas: (state, district) =>
    api
      .get('/api/locations/areas', {
        params: {
          ...(state ? { state } : {}),
          ...(district ? { district } : {}),
        },
      })
      .then((r) => r.data),
  getSlides: (state, district, limit = 350) =>
    api
      .get('/api/locations/slides', {
        params: {
          ...(state ? { state } : {}),
          ...(district ? { district } : {}),
          limit,
        },
      })
      .then((r) => r.data),
};

export const monitoringApi = {
  getLive: (params = {}) => api.get('/api/monitoring/live', { params }).then((r) => r.data),
  searchLocations: (q) => api.get('/api/monitoring/geocode', { params: { q } }).then((r) => r.data),
};

export const riskApi = {
  getDashboardSummary: (params = {}) =>
    api.get('/api/dashboard/summary', { params }).then((r) => r.data),
  predict: (params = {}) => api.get('/api/risk/predict', { params }).then((r) => r.data),
};

export const routeApi = {
  computeSafeRoute: (payload) => api.post('/api/routes/safe', payload).then((r) => r.data),
};

export const reportApi = {
  listReports: (params = {}) => api.get('/api/reports/crack', { params }).then((r) => r.data),
  submitReport: (formData) =>
    api
      .post('/api/reports/crack', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then((r) => r.data),
  verifyReport: (reportId, newStatus = 'Verified') =>
    api
      .post(`/api/reports/crack/${reportId}/verify`, null, {
        params: { new_status: newStatus },
      })
      .then((r) => r.data),
};

export const mlApi = {
  retrain: () => api.post('/api/ml/train').then((r) => r.data),
};

export const alertApi = {
  trigger: (payload) => api.post('/api/alerts/trigger', payload).then((r) => r.data),
  getLogs: (params = {}) => api.get('/api/alerts/logs', { params }).then((r) => r.data),
};

export default api;
