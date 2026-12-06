import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const TOKEN_KEY = 'csi_mudalur_member_token';
const ACTIVE_CHURCH_KEY = 'church_connect_active_church_id';

export async function getStoredActiveChurchId(): Promise<number | null> {
  try {
    const raw =
      Platform.OS === 'web'
        ? typeof window !== 'undefined'
          ? window.localStorage.getItem(ACTIVE_CHURCH_KEY)
          : null
        : await SecureStore.getItemAsync(ACTIVE_CHURCH_KEY);
    if (!raw) return null;
    const parsed = Number(raw);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
  } catch {
    return null;
  }
}

export async function setStoredActiveChurchId(churchId: number): Promise<void> {
  try {
    const val = String(churchId);
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined') window.localStorage.setItem(ACTIVE_CHURCH_KEY, val);
      return;
    }
    await SecureStore.setItemAsync(ACTIVE_CHURCH_KEY, val);
  } catch {
    // ignore
  }
}

const rawApiUrl = (process.env.EXPO_PUBLIC_API_URL || '').trim().replace(/\/+$/, '');
const rawWebUrl = (process.env.EXPO_PUBLIC_WEB_URL || '').trim().replace(/\/+$/, '');

if (!rawApiUrl) {
  throw new Error('Configuration error: EXPO_PUBLIC_API_URL is required (must be a reachable backend URL).');
}
if (!__DEV__ && /^https?:\/\/(localhost|127\.0\.0\.1)/i.test(rawApiUrl)) {
  throw new Error('Configuration error: Production APK cannot use localhost for EXPO_PUBLIC_API_URL.');
}

export const API_BASE_URL = rawApiUrl;
export const WEB_BASE_URL = rawWebUrl || rawApiUrl;

export async function getStoredToken(): Promise<string | null> {
  try {
    if (Platform.OS === 'web') {
      return typeof window !== 'undefined' ? window.localStorage.getItem(TOKEN_KEY) : null;
    }
    return await SecureStore.getItemAsync(TOKEN_KEY);
  } catch {
    return null;
  }
}

export async function setStoredToken(token: string): Promise<void> {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined') window.localStorage.setItem(TOKEN_KEY, token);
    return;
  }
  await SecureStore.setItemAsync(TOKEN_KEY, token);
}

export async function clearStoredToken(): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined') window.localStorage.removeItem(TOKEN_KEY);
      return;
    }
    await SecureStore.deleteItemAsync(TOKEN_KEY);
  } catch {
    // ignore
  }
}

export async function apiFetch<T = unknown>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = await getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.message || data?.error || `Request failed (${res.status})`);
  }
  return data as T;
}
