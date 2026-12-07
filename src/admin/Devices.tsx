import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ApiError, messageOf, type Device } from '../api';
import { ago, cm, dateTime } from '../format';
import { C, space, type } from '../theme';
import type { Feed } from '../useFeed';
import { Bone, BrandScreen, BrandTitle, Empty, Notice, Segmented, T, s } from '../ui';
import { adminApi, type AdminDevice, type NewDevice } from './adminApi';
import { sensorState } from './Overview';
import { ConnectPanel } from './Connect';
import { ActionButton, NumberField, TextField, useConfirm } from './parts';

type SensorChoice = 'jsn_sr04t' | 'sen18';
type Form = {
  code: string; name: string; location: string; wall: string; warning: string; critical: string; interval: string; ssid: string; pass: string;
  sensor: SensorChoice; trig: string; echo: string; buzzer: string; mount: string; analog: string; power: string; aMin: string; aMax: string; aMaxCm: string;
};
// s.tile is made for two-column grids; in a single column it must not stretch
const flat = { flexBasis: 'auto', flexGrow: 0 } as const;
const n = (v: string) => (v.trim() === '' ? NaN : Number(v));

/** The same rules the server applies to a wall (server/src/rules.ts checkDevice), checked before sending. */
function check(f: Form, creating: boolean, wiring: SensorChoice | null, limit: SensorChoice) {
  const e: Record<string, string> = {};
  const wall = n(f.wall), warn = n(f.warning), crit = n(f.critical), every = n(f.interval);
  if (creating && !/^[A-Z0-9-]{2,16}$/.test(f.code.trim().toUpperCase())) e.code = 'Use 2–16 letters, digits or dashes, like FW-04.';
  if (f.name.trim().length < 2) e.name = 'Give the wall a name people will recognise.';
  if (!(wall >= 20 && wall <= 2000)) e.wall_height_cm = 'Wall height must be 20–2000 cm.';
  if (!(warn >= (limit === 'sen18' ? 1 : 5))) e.warning_cm = `Warning must be at least ${limit === 'sen18' ? 1 : 5} cm.`;
  if (!(crit > warn)) e.critical_cm = 'Critical must be higher than Warning.';
  else if (crit > wall) e.critical_cm = 'Critical cannot be above the top of the wall.';
  if (!(Number.isInteger(every) && every >= 5 && every <= 3600)) e.report_interval_s = 'Use a whole number of seconds, 5–3600.';
  if (!f.ssid.trim()) e.wifi_ssid = 'The ESP32 needs the Wi-Fi name to reach the server.';
  if (f.pass && (f.pass.length < 8 || f.pass.length > 63)) e.wifi_password = 'Wi-Fi passwords are 8–63 characters; leave empty for an open network.';
  if (/["\\]/.test(f.pass + f.ssid)) e.wifi_password = 'Quotes and backslashes are not supported.';
  if (wiring === 'jsn_sr04t') {
    const pins = { trig: f.trig, echo: f.echo, buzzer: f.buzzer };
    for (const [k, v] of Object.entries(pins)) if (!/^\d{1,2}$/.test(v.trim()) || Number(v) > 39) e[`pins.${k}`] = 'Use an ESP32 GPIO number, 0–39.';
    if (!e['pins.trig'] && !e['pins.echo'] && f.trig.trim() === f.echo.trim()) e['pins.echo'] = 'TRIG and ECHO need different pins.';
    if (!e['pins.buzzer'] && [f.trig.trim(), f.echo.trim()].includes(f.buzzer.trim())) e['pins.buzzer'] = 'The buzzer needs its own pin.';
    const mount = n(f.mount);
    if (!(mount >= wall + 25)) e['sensor_config.mount_height_cm'] = `At least ${Number.isFinite(wall) ? wall + 25 : 'wall + 25'} cm: the sensor cannot read the last 25 cm in front of it.`;
  }
  if (wiring === 'sen18') {
    const pins = { analog: f.analog.trim(), power: f.power.trim(), buzzer: f.buzzer.trim() };
    for (const [k, v] of Object.entries(pins)) if (!/^\d{1,2}$/.test(v) || Number(v) > 39) e[`pins.${k}`] = 'Use an ESP32 GPIO number, 0–39.';
    const analogN = Number(pins.analog);
    if (!e['pins.analog'] && !(analogN >= 32 && analogN <= 39)) e['pins.analog'] = 'Use an ADC1 pin, GPIO 32–39: the others stop reading while Wi-Fi is on.';
    for (const k of ['power', 'buzzer'] as const) {
      const v = Number(pins[k]);
      if (!e[`pins.${k}`] && ((v >= 6 && v <= 11) || v >= 34)) e[`pins.${k}`] = 'GPIO 6–11 run the flash and 34–39 are input only; choose another pin.';
    }
    if (pins.analog === pins.power) e['pins.power'] = 'The power pin must differ from the signal pin.';
    if (pins.analog === pins.buzzer || pins.power === pins.buzzer) e['pins.buzzer'] = 'The buzzer needs its own pin.';
    const lo = n(f.aMin), hi = n(f.aMax), depth = n(f.aMaxCm);
    if (!(lo >= 0 && lo <= 4095)) e['sensor_config.analog_min'] = 'Use a raw reading from 0 to 4095.';
    if (!(hi >= 0 && hi <= 4095)) e['sensor_config.analog_max'] = 'Use a raw reading from 0 to 4095.';
    else if (!(hi > lo)) e['sensor_config.analog_max'] = 'The reading in water must be higher than the dry reading.';
    if (!(depth > 0 && depth <= 5)) e['sensor_config.analog_max_cm'] = 'The HW-038 / SEN18 senses about 4 cm; enter 1–5 cm.';
  }
  if (limit === 'sen18') {
    if (!e.warning_cm && !(warn <= 5)) e.warning_cm = 'The HW-038 / SEN18 senses about 4 cm; set Warning at or below 5 cm.';
    if (!e.critical_cm && !(crit <= 5)) e.critical_cm = 'The HW-038 / SEN18 senses about 4 cm; set Critical at or below 5 cm.';
  }
  return e;
}

export function AdminDevices({ feed, now }: { feed: Feed; now: number }) {
  const { devices, error, refresh, refreshing } = feed;
  const [open, setOpen] = useState<string | 'new' | null>(null);
  const all = devices ?? [];
  const states = all.map((d) => sensorState(d, now));
  const count = (k: string) => states.filter((x) => x.key === k).length;

  const top = (
    <>
      <View style={s.rowBetween}>
        <BrandTitle title="Devices" subtitle="ESP32 sensors at the flood walls" />
        <Pressable onPress={() => setOpen('new')} accessibilityRole="button" accessibilityLabel="Add a device"
          style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 6, height: 44, paddingHorizontal: 14, borderRadius: 22, backgroundColor: pressed ? '#E2EAF8' : '#FFFFFF' })}>
          <Ionicons name="add" size={20} color={C.navy} /><Text style={[type.headline, { color: C.navy, fontSize: 15 }]}>Add</Text>
        </Pressable>
      </View>
      {devices ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: space.md }}>
          {[['Healthy', count('normal'), '#86EFAC'], ['Warning', count('warning'), '#FCD34D'], ['Critical', count('critical'), '#FCA5A5'], ['Offline', count('offline'), '#FECACA'], ['Not connected', count('waiting'), '#CBD5E1'], ['Maintenance', count('maintenance'), '#FDE68A']]
            .filter(([, c]) => (c as number) > 0)
            .map(([label, c, color]) => (
              <View key={label as string} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.10)' }}>
                <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: color as string }} />
                <Text style={[type.caption, { color: '#FFFFFF', fontWeight: '600' }]}>{c as number} {label as string}</Text>
              </View>
            ))}
        </View>
      ) : null}
    </>
  );

  return (
    <BrandScreen top={top} onRefresh={refresh} refreshing={refreshing}>
      {error ? <Notice tone="error" icon="cloud-offline-outline" title="Server unavailable" body={`${error} Device states may be out of date.`} action="Try again" onAction={refresh} /> : null}
      {!devices ? <View style={{ gap: space.smd }}>{[0, 1, 2].map((i) => <View key={i} style={[s.tile, flat]}><Bone w="60%" h={18} /><Bone w="40%" h={14} style={{ marginTop: 8 }} /></View>)}</View>
        : all.length === 0 ? <Empty icon="hardware-chip-outline" title="No devices yet" body="Add the first ESP32. The app gives you its key to put in the sketch." />
        : (
          <View style={{ gap: space.smd }}>
            {all.map((d, i) => {
              const st = states[i];
              return (
                <Pressable key={d.id} onPress={() => setOpen(d.id)} accessibilityRole="button" accessibilityLabel={`${d.code}, ${d.name}, ${st.label}. Open to edit.`}
                  style={({ pressed }) => [s.tile, flat, { opacity: pressed ? 0.85 : 1, gap: space.smd }]}>
                  <View style={[s.rowCenterStart, { gap: space.smd }]}>
                    <View style={[s.alertIcon, { backgroundColor: st.bg }]}><Ionicons name={st.icon} size={20} color={st.fg} /></View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <T v="headline" numberOfLines={1}>{d.code} · {d.name}</T>
                      <T v="caption" numberOfLines={1}>{d.location || 'No location set'}</T>
                    </View>
                    <View style={[s.badge, { backgroundColor: st.bg }]}><Text style={[type.caption, { color: st.fg, fontWeight: '700' }]}>{st.label}</Text></View>
                  </View>
                  <View style={{ flexDirection: 'row', gap: space.sm }}>
                    <Mini label="Level" value={d.last_level_cm == null ? '—' : `${cm(d.last_level_cm)} cm`} />
                    <Mini label="Thresholds" value={`${cm(d.warning_cm)} / ${cm(d.critical_cm)}`} />
                    <Mini label="Last report" value={d.last_seen_at ? ago(d.last_seen_at, now) : 'never'} />
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}
      {open ? <DeviceEditor id={open === 'new' ? null : open} onClose={() => setOpen(null)} onChanged={refresh} now={now} /> : null}
    </BrandScreen>
  );
}

const Mini = ({ label, value }: { label: string; value: string }) => (
  <View style={{ flex: 1, minWidth: 0, padding: 10, borderRadius: 12, backgroundColor: C.bg }}>
    <T v="caption" numberOfLines={1}>{label}</T>
    <T v="headline" style={[s.num, { fontSize: 15 }]} numberOfLines={1}>{value}</T>
  </View>
);

/** Add a wall, or edit one: details, thresholds, maintenance, the device key, removal. */
function DeviceEditor({ id, onClose, onChanged, now }: { id: string | null; onClose: () => void; onChanged: () => void; now: number }) {
  const insets = useSafeAreaInsets();
  const creating = id == null;
  const [dev, setDev] = useState<AdminDevice | null>(null);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [f, setF] = useState<Form>({
    code: '', name: '', location: '', wall: '150', warning: '50', critical: '80', interval: '30', ssid: '', pass: '',
    sensor: 'jsn_sr04t', trig: '5', echo: '18', buzzer: '14', mount: '', analog: '34', power: '25', aMin: '0', aMax: '400', aMaxCm: '4',
  });
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<{ tone: 'info' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [created, setCreated] = useState<AdminDevice | null>(null);
  const [note, setNote] = useState('');
  const { ask, dialog } = useConfirm();

  useEffect(() => {
    if (creating) return;
    adminApi.device(id!).then((d) => {
      setDev(d);
      setF({
        code: d.code, name: d.name, location: d.location ?? '', wall: String(d.wall_height_cm), warning: String(d.warning_cm), critical: String(d.critical_cm), interval: String(d.report_interval_s), ssid: d.wifi_ssid, pass: d.wifi_password ?? '',
        sensor: d.sensor === 'sen18' ? 'sen18' : 'jsn_sr04t',
        trig: String(d.pins?.trig ?? ''), echo: String(d.pins?.echo ?? ''), buzzer: String(d.pins?.buzzer ?? ''), mount: String(d.sensor_config?.mount_height_cm ?? ''),
        analog: String(d.pins?.analog ?? '34'), power: String(d.pins?.power ?? '25'),
        aMin: String(d.sensor_config?.analog_min ?? 0), aMax: String(d.sensor_config?.analog_max ?? 400), aMaxCm: String(d.sensor_config?.analog_max_cm ?? 4),
      });
    }).catch((e) => setLoadErr(messageOf(e)));
  }, [id, creating]);

  // pins, sensor and calibration are edited here for ESP32 walls added in the app (ultrasonic or HW-038 / SEN18);
  // other boards keep the wiring they were set up with, and their sketch is still generated below
  const sensorEditable = creating || (!!dev && dev.board === 'esp32' && (dev.sensor === 'sen18' || /sr04/.test(dev.sensor)));
  const sensor: SensorChoice = creating ? f.sensor : dev?.sensor === 'sen18' ? 'sen18' : 'jsn_sr04t';
  const set = (k: keyof Form) => (v: string) => { setF((p) => ({ ...p, [k]: v })); setErrs({}); setMsg(null); };
  const fail = (e: unknown) => {
    if (e instanceof ApiError && Object.keys(e.errors).length) {
      setErrs(e.errors);
      setMsg({ tone: 'error', text: Object.values(e.errors)[0] });
    } else setMsg({ tone: 'error', text: messageOf(e) });
  };

  async function save() {
    const e = check(f, creating, sensorEditable ? sensor : null, sensor);
    setErrs(e);
    if (Object.keys(e).length) return;
    setBusy('save');
    try {
      const base = { name: f.name, location: f.location, wall_height_cm: n(f.wall), warning_cm: n(f.warning), critical_cm: n(f.critical), report_interval_s: n(f.interval) };
      if (creating) {
        const body: NewDevice = {
          ...base, code: f.code, wifi_ssid: f.ssid.trim(), wifi_password: f.pass, sensor: f.sensor,
          ...(f.sensor === 'sen18' ? {
            pins: { analog: n(f.analog), power: n(f.power), buzzer: n(f.buzzer) },
            sensor_config: { analog_min: n(f.aMin), analog_max: n(f.aMax), analog_max_cm: n(f.aMaxCm) },
          } : {}),
        };
        setCreated(await adminApi.createDevice(body));
      } else {
        const wiringPatch = !sensorEditable ? {} : sensor === 'sen18'
          ? {
              pins: { ...dev!.pins, analog: n(f.analog), power: n(f.power), buzzer: n(f.buzzer) },
              sensor_config: { ...dev!.sensor_config, analog_min: n(f.aMin), analog_max: n(f.aMax), analog_max_cm: n(f.aMaxCm) },
            }
          : {
              pins: { ...dev!.pins, trig: n(f.trig), echo: n(f.echo), buzzer: n(f.buzzer) },
              sensor_config: { ...dev!.sensor_config, mount_height_cm: n(f.mount) },
            };
        const patch = { ...base, wifi_ssid: f.ssid.trim(), wifi_password: f.pass, ...wiringPatch };
        const changedWiring = sensorEditable && (sensor === 'sen18'
          ? (['analog', 'power', 'buzzer'] as const).some((k) => Number(dev!.pins[k]) !== n(f[k]))
            || Number(dev!.sensor_config.analog_min) !== n(f.aMin)
            || Number(dev!.sensor_config.analog_max) !== n(f.aMax)
            || Number(dev!.sensor_config.analog_max_cm) !== n(f.aMaxCm)
          : (['trig', 'echo', 'buzzer'] as const).some((k) => Number(dev!.pins[k]) !== n(f[k]))
            || Number(dev!.sensor_config.mount_height_cm) !== n(f.mount));
        const wiringChanged = dev!.wifi_ssid !== patch.wifi_ssid || dev!.wifi_password !== patch.wifi_password || changedWiring;
        setDev(await adminApi.updateDevice(id!, patch));
        setMsg({ tone: 'info', text: wiringChanged
          ? 'Saved. Wi-Fi, pins and sensor calibration are written into the sketch: share it again and re-upload it to the ESP32.'
          : 'Saved. The ESP32 uses the new thresholds from its next report; alerts follow them at once.' });
      }
      onChanged();
    } catch (x) { fail(x); }
    finally { setBusy(null); }
  }

  async function maintenance(on: boolean) {
    if (on && note.trim().length < 3) { setErrs({ note: 'Say what is being done, so residents know why the wall is quiet.' }); return; }
    setBusy('maint');
    try { setDev(await adminApi.setMaintenance(id!, on, note.trim())); setNote(''); onChanged(); setMsg({ tone: 'info', text: on ? 'In maintenance: no alerts from this wall until you end it.' : 'Back in service.' }); }
    catch (x) { fail(x); }
    finally { setBusy(null); }
  }

  async function remove() {
    if (!dev) return;
    const ok = await ask({ title: `Remove ${dev.code}?`, body: `This deletes ${dev.code}, all its readings and alerts. The ESP32 stops being accepted. This cannot be undone.`, action: 'Remove device', danger: true, typeToConfirm: dev.code });
    if (!ok) return;
    setBusy('delete');
    try { await adminApi.deleteDevice(dev.id, dev.code); onChanged(); onClose(); }
    catch (x) { fail(x); setBusy(null); }
  }

  const title = creating ? 'Add a device' : dev ? `${dev.code} · ${dev.name}` : 'Device';
  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        <View style={{ backgroundColor: C.navy, paddingTop: insets.top + space.smd, paddingBottom: space.md, paddingHorizontal: space.md, flexDirection: 'row', alignItems: 'center', gap: space.smd }}>
          <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="close" size={22} color="#FFFFFF" />
          </Pressable>
          <Text style={[type.title, { color: '#FFFFFF', fontSize: 20, flex: 1 }]} numberOfLines={1} accessibilityRole="header">{title}</Text>
        </View>
        <ScrollView contentContainerStyle={{ padding: space.md, paddingBottom: insets.bottom + space.xl, gap: space.md, width: '100%', maxWidth: 640, alignSelf: 'center' }} keyboardShouldPersistTaps="handled">
          {loadErr ? <Notice tone="error" title="Could not load this device" body={loadErr} /> : null}
          {created ? (
            <View style={[s.tile, flat, { gap: space.smd }]}>
              <View style={[s.rowCenterStart, { gap: space.sm }]}><Ionicons name="checkmark-circle" size={22} color={C.online} /><T v="headline">{created.code} added</T></View>
              <T v="subhead" style={{ color: C.text }}>It shows Not connected until the ESP32 reports. Its sketch is below, with the key already in it. Change pins or the sensor height later from this device.</T>
              <T v="headline" style={{ marginTop: space.xs }}>Connect the ESP32</T>
              <ConnectPanel dev={created} />
              <ActionButton label="Done" onPress={onClose} />
            </View>
          ) : !creating && !dev && !loadErr ? <Bone w="100%" h={300} /> : !loadErr ? (
            <>
              {msg ? <Notice tone={msg.tone} title={msg.tone === 'error' ? 'Not saved' : 'Done'} body={msg.text} /> : null}
              {dev ? (
                <View style={[s.tile, flat, { flexDirection: 'row', gap: space.sm }]}>
                  <Mini label="Status" value={sensorState(dev, now).label} />
                  <Mini label="Level" value={dev.last_level_cm == null ? '—' : `${cm(dev.last_level_cm)} cm`} />
                  <Mini label="Signal" value={dev.rssi == null ? '—' : `${dev.rssi} dBm`} />
                </View>
              ) : null}
              {dev ? <T v="caption">{dev.last_seen_at ? `Last report ${dateTime(dev.last_seen_at, now)} · every ${dev.report_interval_s} s · firmware ${dev.firmware ?? '—'}` : 'This ESP32 has not reported yet.'}</T> : null}

              <T v="headline">Details</T>
              {creating ? <TextField label="Code" value={f.code} onChange={(v) => set('code')(v.toUpperCase().replace(/\s+/g, '-'))} error={errs.code} hint="Short and unique" placeholder="FW-04" autoCapitalize="characters" /> : null}
              <TextField label="Name" value={f.name} onChange={set('name')} error={errs.name} placeholder="San Roque creek wall" />
              <TextField label="Location" value={f.location} onChange={set('location')} error={errs.location} hint="Shown to residents with the wall" placeholder="Barangay, nearest landmark" />

              <T v="headline" style={{ marginTop: space.sm }}>Water-level thresholds</T>
              <T v="subhead">Normal is below Warning. Applied by the server to the next reading; no reflashing needed.</T>
              <View style={{ flexDirection: 'row', gap: space.sm }}>
                <NumberField label="Warning at" value={f.warning} onChange={set('warning')} unit="cm" error={errs.warning_cm} placeholder="50" />
                <NumberField label="Critical at" value={f.critical} onChange={set('critical')} unit="cm" error={errs.critical_cm} placeholder="80" />
              </View>
              <View style={{ flexDirection: 'row', gap: space.sm }}>
                <NumberField label="Wall height" value={f.wall} onChange={set('wall')} unit="cm" error={errs.wall_height_cm} placeholder="150" />
                <NumberField label="Report every" value={f.interval} onChange={set('interval')} unit="s" error={errs.report_interval_s} placeholder="30" />
              </View>
              {creating ? (
                <>
                  <T v="headline" style={{ marginTop: space.sm }}>Sensor</T>
                  <Segmented value={f.sensor} onChange={(v) => { setF((p) => ({ ...p, sensor: v, ...(v === 'sen18' ? { warning: '2', critical: '4' } : Number(p.warning) < 5 ? { warning: '50', critical: '80' } : {}) })); setErrs({}); setMsg(null); }}
                    options={[{ id: 'jsn_sr04t', label: 'JSN-SR04T' }, { id: 'sen18', label: 'SEN18 / HW-038' }]} />
                  {errs.sensor ? <Text style={s.err}>{errs.sensor}</Text> : null}
                  <T v="caption">{f.sensor === 'sen18'
                    ? 'An HW-038 / SEN18 resistive sensor: it reads about 4 cm of water, so it suits a small test wall. Its power pin is switched off between readings to slow corrosion.'
                    : 'A JSN-SR04T waterproof ultrasonic sensor mounted above the water, looking down. Reads 25–450 cm.'}</T>
                </>
              ) : null}

              <T v="headline" style={{ marginTop: space.sm }}>Wi-Fi for the ESP32</T>
              <TextField label="Wi-Fi name" value={f.ssid} onChange={set('ssid')} error={errs.wifi_ssid} autoCapitalize="none" placeholder="Network the ESP32 joins (2.4 GHz)" />
              <TextField label="Wi-Fi password" value={f.pass} onChange={set('pass')} error={errs.wifi_password} autoCapitalize="none" secureTextEntry hint="Only written into the sketch" placeholder="8–63 characters, or empty if open" />
              {sensorEditable ? (
                sensor === 'sen18' ? (
                  <>
                    <T v="headline" style={{ marginTop: space.sm }}>Wiring (ESP32 + HW-038 / SEN18)</T>
                    <View style={{ flexDirection: 'row', gap: space.sm }}>
                      <NumberField label="Signal pin" value={f.analog} onChange={set('analog')} unit="GPIO" error={errs['pins.analog']} hint="Must be ADC1: GPIO 32–39" placeholder="34" />
                      <NumberField label="Power pin" value={f.power} onChange={set('power')} unit="GPIO" error={errs['pins.power']} hint="Switched off between readings" placeholder="25" />
                    </View>
                    <View style={{ flexDirection: 'row', gap: space.sm }}>
                      <NumberField label="Buzzer pin" value={f.buzzer} onChange={set('buzzer')} unit="GPIO" error={errs['pins.buzzer']} placeholder="14" />
                      <View style={{ flex: 1 }} />
                    </View>
                    <T v="headline" style={{ marginTop: space.sm }}>HW-038 / SEN18 calibration</T>
                    <T v="subhead">Read the raw value with the sensor dry, then while it is under water. The HW-038 traces sense about 4 cm, so the wet depth must be 1–5 cm.</T>
                    <View style={{ flexDirection: 'row', gap: space.sm }}>
                      <NumberField label="Dry reading" value={f.aMin} onChange={set('aMin')} unit="raw" error={errs['sensor_config.analog_min']} placeholder="0" />
                      <NumberField label="Wet reading" value={f.aMax} onChange={set('aMax')} unit="raw" error={errs['sensor_config.analog_max']} placeholder="400" />
                    </View>
                    <View style={{ flexDirection: 'row', gap: space.sm }}>
                      <NumberField label="Wet depth" value={f.aMaxCm} onChange={set('aMaxCm')} unit="cm" error={errs['sensor_config.analog_max_cm']} hint="Depth at the wet reading" placeholder="4" />
                      <View style={{ flex: 1 }} />
                    </View>
                  </>
                ) : (
                  <>
                    <T v="headline" style={{ marginTop: space.sm }}>Wiring (ESP32 + JSN-SR04T)</T>
                    <View style={{ flexDirection: 'row', gap: space.sm }}>
                      <NumberField label="TRIG pin" value={f.trig} onChange={set('trig')} unit="GPIO" error={errs['pins.trig']} placeholder="5" />
                      <NumberField label="ECHO pin" value={f.echo} onChange={set('echo')} unit="GPIO" error={errs['pins.echo']} placeholder="18" />
                    </View>
                    <View style={{ flexDirection: 'row', gap: space.sm }}>
                      <NumberField label="Buzzer pin" value={f.buzzer} onChange={set('buzzer')} unit="GPIO" error={errs['pins.buzzer']} placeholder="14" />
                      <NumberField label="Sensor height" value={f.mount} onChange={set('mount')} unit="cm" error={errs['sensor_config.mount_height_cm']} hint="Sensor face to the empty channel bed" placeholder="200" />
                    </View>
                  </>
                )
              ) : (
                <T v="caption">This wall uses a {dev?.board.replace(/_/g, ' ')} board with a {dev?.sensor.replace(/_/g, ' ')} sensor. Its wiring stays as set up; the sketch below matches it.</T>
              )}
              <ActionButton label={creating ? 'Add device' : 'Save changes'} icon={creating ? 'add' : 'checkmark'} onPress={save} busy={busy === 'save'} />

              {dev ? (
                <>
                  <T v="headline" style={{ marginTop: space.md }}>Maintenance</T>
                  {dev.maintenance ? (
                    <View style={[s.tile, flat, { gap: space.sm }]}>
                      <T v="subhead" style={{ color: C.text }}>In maintenance: {dev.maintenance_note}. No alerts are raised for this wall.</T>
                      <ActionButton label="End maintenance" kind="secondary" onPress={() => maintenance(false)} busy={busy === 'maint'} />
                    </View>
                  ) : (
                    <View style={[s.tile, flat, { gap: space.sm }]}>
                      <T v="subhead">Deactivate alerts while the sensor is being repaired. Readings are still stored.</T>
                      <TextInput value={note} onChangeText={(v) => { setNote(v); setErrs({}); }} placeholder="What is being done, e.g. replacing the sensor" placeholderTextColor={C.muted} accessibilityLabel="What is being done" style={[s.input, errs.note && { borderColor: C.red }]} />
                      {errs.note ? <Text style={s.err}>{errs.note}</Text> : null}
                      <ActionButton label="Start maintenance" kind="secondary" icon="construct-outline" onPress={() => maintenance(true)} busy={busy === 'maint'} />
                    </View>
                  )}

                  <T v="headline" style={{ marginTop: space.md }}>Connect the ESP32</T>
                  <ConnectPanel dev={dev} />
                  <T v="caption">The sketch carries the device key. Keep it private: anyone with the key can post readings for {dev.code}.</T>

                  <View style={{ marginTop: space.md }}>
                    <ActionButton label={`Remove ${dev.code}`} kind="danger" icon="trash-outline" onPress={remove} busy={busy === 'delete'} />
                  </View>
                </>
              ) : null}
            </>
          ) : null}
        </ScrollView>
        {dialog}
      </View>
    </Modal>
  );
}

export type { Device };
