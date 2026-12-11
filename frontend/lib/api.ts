import axios from 'axios';
import { API_BASE_URL } from './apiConfig';

export { API_BASE_URL };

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
