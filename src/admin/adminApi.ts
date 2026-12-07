// The admin side of the API. Every one of these endpoints is guarded on the server (@Roles('admin') in
// server/src/admin-api.ts, auth.ts, settings.ts and audit.ts): a regular account gets 403 whatever the app shows.
import { apiRequest, cleanPassword, type Device, type Hotline } from '../api';

export interface UserRow {
  id: number; email: string; phone: string | null; name: string; role: 'admin' | 'operator' | 'viewer';
  active: boolean; must_change_password: boolean; last_login_at: string | null; created_at: string; is_super?: boolean;
}
export interface AuditRow { id: number; actor_email: string | null; action: string; target: string | null; summary: string; created_at: string }
export interface SeriesPoint { t: string; level_cm: number; max_cm: number }
export interface SystemSettings {
  org_name: string; timezone_label: string; offline_after_intervals: number; keep_readings_days: number; keep_audit_days: number;
  notify_warning: boolean; notify_critical: boolean; notify_recovered: boolean; notify_offline: boolean; alert_cooldown_min: number; push_enabled: boolean;
}
export interface SystemInfo { database: string; database_host: string | null; simulator: boolean; server_time: string; lan_urls: string[]; public_url: string | null }
/** A device as an admin sees it: with its secret key and Wi-Fi password. */
export type AdminDevice = Device & {
  device_key: string; board: string; sensor: string; pins: Record<string, number | string>; sensor_config: Record<string, unknown>;
  wifi_ssid: string; wifi_password: string; gsm_enabled: boolean;
  rssi: number | null; battery_v: number | null; firmware: string | null; simulated: boolean; maintenance_since: string | null;
};
/** What the app sends to add a wall: the rest comes from the sensor defaults in newDeviceBody(). */
export interface NewDevice {
  code: string; name: string; location: string; wall_height_cm: number; warning_cm: number; critical_cm: number; report_interval_s: number; wifi_ssid: string; wifi_password: string;
  /** the two sensors the app can add directly; other profiles are configured by editing the device later */
  sensor?: 'jsn_sr04t' | 'sen18';
  pins?: Record<string, number | string>;
  sensor_config?: Record<string, unknown>;
}

const send = (method: string, body?: unknown): RequestInit => ({ method, body: body === undefined ? undefined : JSON.stringify(body) });

/**
 * A new ESP32 with a JSN-SR04T ultrasonic sensor on the usual pins (the usual wiring; editable per device),
 * or an HW-038 / SEN18 analog sensor whose power pin is switched so its exposed traces last longer.
 * The flood wall is fixed: the board only measures, reports and sounds its siren.
 */
export function newDeviceBody(d: NewDevice) {
  const sensor = d.sensor ?? 'jsn_sr04t';
  const defaults = sensor === 'sen18'
    ? { pins: { analog: 34, power: 25, buzzer: 14 }, sensor_config: { analog_min: 0, analog_max: 400, analog_max_cm: 4 } }
    : { pins: { trig: 5, echo: 18, buzzer: 14 }, sensor_config: { mount_height_cm: d.wall_height_cm + 50 } };
  return {
    code: d.code.trim().toUpperCase(), name: d.name.trim(), location: d.location.trim(),
    wall_height_cm: d.wall_height_cm, warning_cm: d.warning_cm, critical_cm: d.critical_cm, report_interval_s: d.report_interval_s,
    wifi_ssid: d.wifi_ssid, wifi_password: d.wifi_password,
    board: 'esp32', sensor, board_label: null, gsm_enabled: false,
    pins: d.pins ?? defaults.pins,
    sensor_config: d.sensor_config ?? defaults.sensor_config,
  };
}

export const adminApi = {
  users: () => apiRequest<UserRow[]>('/users'),
  setActive: (id: number, active: boolean) => apiRequest<UserRow>(`/users/${id}`, send('PATCH', { active })),
  deleteUser: (id: number) => apiRequest<{ ok: true }>(`/users/${id}`, send('DELETE')),
  /** A new admin gets a temporary password and must choose their own at first sign-in. */
  createAdmin: (name: string, email: string, password: string) => apiRequest<UserRow>('/users', send('POST', { name: name.trim(), email: email.trim().toLowerCase(), role: 'admin', password: cleanPassword(password) })),
  setRole: (id: number, role: 'admin' | 'viewer') => apiRequest<UserRow>(`/users/${id}`, send('PATCH', { role })),
  resetPassword: (id: number, password: string) => apiRequest<UserRow>(`/users/${id}/reset-password`, send('POST', { password: cleanPassword(password) })),

  device: (id: string) => apiRequest<AdminDevice>(`/devices/${id}`),
  createDevice: (d: NewDevice) => apiRequest<AdminDevice>('/devices', send('POST', newDeviceBody(d))),
  updateDevice: (id: string, patch: Partial<NewDevice> & { sensor_config?: Record<string, unknown>; pins?: Record<string, number | string> }) => apiRequest<AdminDevice>(`/devices/${id}`, send('PATCH', patch)),
  deleteDevice: (id: string, code: string) => apiRequest<{ ok: true }>(`/devices/${id}?confirm=${encodeURIComponent(code)}`, send('DELETE')),
  setMaintenance: (id: string, on: boolean, note = '') => apiRequest<AdminDevice>(`/devices/${id}/maintenance`, send('POST', { on, note })),
  series: (id: string, hours = 24, bucket = 30) => apiRequest<SeriesPoint[]>(`/devices/${id}/series?hours=${hours}&bucket=${bucket}`),

  hotlines: () => apiRequest<Hotline[]>('/hotlines/all'),
  createHotline: (h: { name: string; number: string; note: string; active: boolean }) => apiRequest<Hotline>('/hotlines', send('POST', h)),
  updateHotline: (id: number, h: Partial<{ name: string; number: string; note: string; active: boolean }>) => apiRequest<Hotline>(`/hotlines/${id}`, send('PATCH', h)),
  deleteHotline: (id: number) => apiRequest<{ ok: true }>(`/hotlines/${id}`, send('DELETE')),
  orderHotlines: (ids: number[]) => apiRequest<Hotline[]>('/hotlines/order', send('POST', { ids })),

  settings: () => apiRequest<SystemSettings>('/settings'),
  updateSettings: (s: Partial<SystemSettings>) => apiRequest<SystemSettings>('/settings', send('PATCH', s)),
  audit: (limit = 12) => apiRequest<{ rows: AuditRow[]; more: boolean }>(`/audit?limit=${limit}`),
  system: () => apiRequest<SystemInfo>('/system'),
};

export type { Device };
