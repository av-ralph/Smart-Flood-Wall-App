// Talks to the existing NestJS API in server/. Only endpoints that already exist are used:
//   POST /auth/login · GET /auth/me · POST /auth/password (admins) · GET /devices · GET /devices/:id/readings · GET /alerts
// These and GET /hotlines are public: residents use the app without an account.
import * as Network from 'expo-network';
import { getToken, setToken } from './storage';
import { t } from './i18n';

/** Set at build time in mobile/.env, e.g. EXPO_PUBLIC_API_URL=https://your-server.onrender.com/api */
/**
 * Phone keyboards can type look-alike characters (a full-width ！) or invisible ones (zero-width spaces) that look
 * identical on screen, and Samsung keyboards add a space after "!". Passwords are cleaned the same way here and on
 * the server (server/src/auth.ts): look-alikes made plain, invisible characters dropped, edge spaces ignored.
 */
export const cleanPassword = (p: string) => p.normalize('NFKC').replace(/[​-‍⁠﻿­]/g, '').trim();

export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000/api').replace(/\/+$/, '');

export type Status = 'normal' | 'warning' | 'critical';
export type Role = 'admin' | 'operator' | 'viewer';

export interface User { id: number; email: string; name: string; role: Role; must_change_password: boolean; /** the first admin (ADMIN_EMAIL): the only one who manages admin accounts */ is_super?: boolean }

/** A wall as GET /devices returns it. `status` and `online` are worked out by the server. */
export interface Device {
  id: string; code: string; name: string; location: string;
  wall_height_cm: number; warning_cm: number; critical_cm: number; report_interval_s: number;
  last_level_cm: number | null; last_seen_at: string | null;
  status: Status; online: boolean; maintenance?: boolean; maintenance_note?: string | null;
}
/** An emergency number from the server; admins manage the list. `placeholder` = a starter number not replaced yet. */
export interface Hotline { id: number; name: string; number: string; note: string; active: boolean; placeholder: boolean; sort_order: number }
export interface Reading { id: number; level_cm: number; created_at: string }
export interface Alert {
  id: number; device_id: string; kind: 'warning' | 'critical' | 'recovered' | 'offline' | 'online';
  level_cm: number | null; message: string; created_at: string;
}

/**
 * Why a request failed, so the screen can say the right thing:
 * offline = this phone has no internet; network = the phone is online but the server does not answer;
 * server = the server answered with an error; auth = signed out; password = a temporary password must be replaced
 * first; input = the server refused what was sent.
 */
export type Problem = 'offline' | 'network' | 'server' | 'auth' | 'password' | 'input';

/** True when the phone itself has no connection (as opposed to the server being down). */
async function phoneOffline() {
  try {
    const n = await Network.getNetworkStateAsync();
    return n.isConnected === false || n.isInternetReachable === false;
  } catch { return false; }
}
export class ApiError extends Error {
  /** one message per field when the server could tell which field was wrong (e.g. { email: 'Enter a valid email address' }) */
  constructor(public problem: Problem, message: string, public status = 0, public errors: Record<string, string> = {}) { super(message); }
}

let onSignedOut: () => void = () => {};
let onMustChange: () => void = () => {};
export const setAuthHandlers = (out: () => void, mustChange: () => void) => { onSignedOut = out; onMustChange = mustChange; };

async function req<T>(path: string, init: RequestInit = {}, timeoutMs = 12000): Promise<T> {
  const token = await getToken();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      ...init,
      signal: ctrl.signal,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...init.headers },
    });
  } catch {
    clearTimeout(timer);
    if (await phoneOffline()) throw new ApiError('offline', t('err.offline'));
    throw new ApiError('network', ctrl.signal.aborted
      ? t('err.slow')
      : t('err.down'));
  } finally { clearTimeout(timer); }

  const body = await res.json().catch(() => null);
  if (res.ok) return body as T;
  const message: string = Array.isArray(body?.message) ? body.message.join('. ') : body?.message ?? `The server answered with error ${res.status}.`;
  if (res.status === 401 && !path.startsWith('/auth/login')) {
    await setToken(null);
    onSignedOut();
    throw new ApiError('auth', t('err.session'), 401);
  }
  if (res.status === 403 && /new password/i.test(message)) { onMustChange(); throw new ApiError('password', message, 403); }
  if (res.status >= 500) throw new ApiError('server', t('err.server'), res.status);
  throw new ApiError('input', message, res.status, body?.errors ?? {});
}

/** For the admin section (src/admin/adminApi.ts): the same request path, timeouts and error handling. */
export const apiRequest = <T,>(path: string, init: RequestInit = {}) => req<T>(path, init);

const post = (body: unknown): RequestInit => ({ method: 'POST', body: JSON.stringify(body) });

export const api = {
  async login(email: string, password: string) {
    const r = await req<{ token: string; user: User }>('/auth/login', post({ email: email.trim().toLowerCase(), password: cleanPassword(password) }));
    await setToken(r.token);
    return r.user;
  },
  me: () => req<User>('/auth/me'),
  changePassword: (current_password: string, new_password: string) => req<{ ok: true }>('/auth/password', post({ current_password: cleanPassword(current_password), new_password: cleanPassword(new_password) })),
  devices: () => req<Device[]>('/devices'),
  readings: (id: string, limit = 40) => req<Reading[]>(`/devices/${id}/readings?limit=${limit}`),
  alerts: (limit = 200) => req<Alert[]>(`/alerts?limit=${limit}`),
  hotlines: () => req<Hotline[]>('/hotlines'),
};

/** A message for any error. */
export const messageOf = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong. Try again.');
