import axios from 'axios';

const rawApiUrl = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000').replace(/\/+$/, '');
export const API_BASE_URL = rawApiUrl.endsWith('/api') ? rawApiUrl : `${rawApiUrl}/api`;

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('csim_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    const churchId = localStorage.getItem('admin_active_church_id');
    if (churchId) {
      config.headers['X-Church-Id'] = churchId;
    }
  }
  return config;
});
