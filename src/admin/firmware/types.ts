export type BoardId = 'esp32' | 'esp8266' | 'uno_r4_wifi' | 'mkr_wifi_1010' | 'pico_w' | 'uno_esp01' | 'custom';
export type SensorId = 'jsn_sr04t' | 'hc_sr04' | 'float_switch' | 'pressure_analog' | 'sen18';
export type Status = 'normal' | 'warning' | 'critical';
export type CommandName = 'buzzer_test' | 'reboot';

export type Pins = Record<string, number | string>;

export interface SensorConfig {
  mount_height_cm?: number;   // ultrasonic: distance from sensor face down to the riverbed (empty channel)
  float_heights_cm?: [number, number, number];
  analog_min?: number;        // raw ADC reading at 0 cm
  analog_max?: number;        // raw ADC reading at analog_max_cm
  analog_max_cm?: number;
}

export interface Device {
  id: string;
  code: string;
  name: string;
  location: string;
  board: BoardId;
  board_label?: string | null;
  sensor: SensorId;
  pins: Pins;
  sensor_config: SensorConfig;
  wifi_ssid: string;
  wifi_password: string;
  gsm_enabled: boolean;
  report_interval_s: number;
  wall_height_cm: number;
  warning_cm: number;
  critical_cm: number;
  device_key: string;
  last_level_cm: number | null;
  last_seen_at: string | null;
  rssi: number | null;
  battery_v: number | null;
  firmware: string | null;
  simulated: boolean;
  created_at: string;
  status: Status;
  online: boolean;
  maintenance: boolean;
  maintenance_note: string | null;
  maintenance_since: string | null;
}

export interface Reading {
  id: number;
  device_id: string;
  level_cm: number;
  distance_cm: number | null;
  rssi: number | null;
  battery_v: number | null;
  created_at: string;
}

export interface Command {
  id: number;
  device_id: string;
  command: CommandName;
  status: 'pending' | 'sent' | 'done' | 'failed' | 'cancelled';
  requested_by: string | null;
  created_at: string;
  sent_at: string | null;
  done_at: string | null;
}

export interface Alert {
  id: number;
  device_id: string;
  kind: 'warning' | 'critical' | 'recovered' | 'offline' | 'online';
  level_cm: number | null;
  message: string;
  created_at: string;
  acknowledged_at: string | null;
  acknowledged_by: string | null;
}

export interface Contact {
  id: number;
  name: string;
  phone: string;
  role: string;
  sms_enabled: boolean;
  created_at: string;
}

/** What a device sends to POST /api/device/report (with its X-Device-Key header): the same for every board. */
export interface ReportPayload {
  level_cm: number;
  distance_cm?: number | null;
  rssi?: number | null;
  battery_v?: number | null;
  firmware?: string | null;
  ack_command?: number | null;
}

/** What the server answers: settings and at most one command. */
export interface ReportReply {
  ok: true;
  status: Status;
  interval_s: number;
  warning_cm: number;
  critical_cm: number;
  command: { id: number; name: CommandName } | null;
  sms: string[];
}

export type DeviceDraft = Omit<Device, 'id' | 'device_key' | 'last_level_cm' | 'last_seen_at' | 'rssi' | 'battery_v' | 'firmware' | 'created_at' | 'simulated' | 'status' | 'online' | 'maintenance' | 'maintenance_note' | 'maintenance_since'>;

export interface SeriesPoint { t: string; level_cm: number; max_cm: number }

export interface SystemInfo {
  database: string;
  database_host: string | null;
  simulator: boolean;
  server_time: string;
  public_url: string | null;
  lan_urls: string[];
  seen_as: string;
}

export type Role = 'admin' | 'operator' | 'viewer';
export interface AdminUser { id: number; email: string; name: string; role: Role; must_change_password: boolean }

export interface UserRow {
  id: number; email: string; name: string; role: Role; active: boolean; must_change_password: boolean;
  last_login_at: string | null; password_changed_at: string | null; created_at: string;
}

export interface AuditRow {
  id: number; actor_email: string | null; action: string; target: string | null; summary: string;
  detail: Record<string, unknown> | null; ip: string | null; created_at: string;
}

export interface SystemSettings {
  org_name: string;
  timezone_label: string;
  offline_after_intervals: number;
  keep_readings_days: number;
  keep_audit_days: number;
}

export interface Usage {
  readings: number; alerts: number; audit: number; oldest_reading: string | null;
  last_cleanup: { at: string; readings: number; audit: number } | null;
}
