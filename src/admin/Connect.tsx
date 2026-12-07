// "Connect the ESP32": the full Arduino sketch for a device, built in the app from its settings (src/admin/firmware/).
import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { Platform, ScrollView, Share, Text, View } from 'react-native';
import { API_URL } from '../api';
import { C, space, type } from '../theme';
import { T, s } from '../ui';
import type { AdminDevice } from './adminApi';
import { board } from './firmware/boards';
import { endpoint, generateFirmware } from './firmware/firmware';
import type { Device as SketchDevice } from './firmware/types';
import { ActionButton } from './parts';

export function ConnectPanel({ dev }: { dev: AdminDevice }) {
  const [show, setShow] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const conn = useMemo(() => ({ apiUrl: API_URL }), []);
  const files = useMemo(() => generateFirmware(dev as unknown as SketchDevice, conn), [dev, conn]);
  const b = board(dev.board as SketchDevice['board']);
  const sketch = files[0];
  const local = /localhost|127\.0\.0\.1|192\.168\.|10\.\d+\./.test(API_URL);

  async function share() {
    setNote(null);
    if (Platform.OS === 'web') { setShow(true); setNote('Select the sketch below and copy it.'); return; }
    try { await Share.share({ title: sketch.name, message: sketch.code }); }
    catch { setShow(true); setNote('Sharing is not available here. Select the sketch below and copy it.'); }
  }

  return (
    <View style={[s.tile, { flexBasis: 'auto', flexGrow: 0, gap: space.smd }]}>
      <T v="subhead" style={{ color: C.text }}>
        {'The sketch already has this wall’s Wi-Fi, device key, pins and the server address. Send it to the computer you flash the ESP32 from (email, Messenger or Drive), open it in Arduino IDE and upload.'}
      </T>
      {local ? <Text style={s.err}>This app is pointed at a local server ({API_URL}). A board in the field needs the public https address.</Text> : null}
      <Steps items={[
        `Arduino IDE: install the board package "${b.core}" and the libraries ${b.libraries.join(', ')}.`,
        dev.sensor === 'sen18'
          ? `Tools > Board: ${b.boardSelect}. Wire the HW-038 / SEN18 signal (S) to GPIO ${dev.pins.analog}, power (+) to GPIO ${dev.pins.power} and ground to GND.`
          : /sr04/.test(dev.sensor)
            ? `Tools > Board: ${b.boardSelect}. Wire the sensor TRIG to pin ${dev.pins.trig} and ECHO to pin ${dev.pins.echo}.`
            : `Tools > Board: ${b.boardSelect}. The pins are listed at the top of the sketch.`,
        `Upload ${sketch.name}. Within ${dev.report_interval_s} s this wall changes from Not connected to Healthy.`,
      ]} />
      <View style={{ padding: space.smd, borderRadius: 12, backgroundColor: C.bg, gap: 4 }}>
        <T v="caption">The board posts to</T>
        <Text selectable style={[type.subhead, { color: C.text, fontFamily: 'monospace' }]}>{endpoint(conn)}</Text>
      </View>
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <View style={{ flex: 1 }}><ActionButton label="Share sketch" icon="share-outline" onPress={share} /></View>
        <View style={{ flex: 1 }}><ActionButton label={show ? 'Hide' : 'View sketch'} kind="secondary" icon="code-slash-outline" onPress={() => setShow((v) => !v)} /></View>
      </View>
      {note ? <T v="caption">{note}</T> : null}
      {show ? (
        <ScrollView horizontal style={{ maxHeight: 360, borderRadius: 12, backgroundColor: '#0B1530' }} contentContainerStyle={{ padding: space.smd }}>
          <ScrollView nestedScrollEnabled>
            <Text selectable style={{ fontFamily: 'monospace', fontSize: 12, lineHeight: 17, color: '#DCE7FB' }}>{sketch.code}</Text>
          </ScrollView>
        </ScrollView>
      ) : null}
    </View>
  );
}

function Steps({ items }: { items: string[] }) {
  return (
    <View style={{ gap: 8 }}>
      {items.map((t, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: C.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={[type.caption, { color: C.primaryDeep, fontWeight: '700' }]}>{i + 1}</Text>
          </View>
          <T v="subhead" style={{ flex: 1, color: C.text }}>{t}</T>
        </View>
      ))}
    </View>
  );
}

export const ConnectIcon = () => <Ionicons name="hardware-chip-outline" size={18} color={C.primaryDeep} />;
