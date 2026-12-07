// Admin: the emergency hotlines residents see. Create, edit, show/hide, reorder and delete; saved on the server.
import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ApiError, messageOf, type Hotline } from '../api';
import { C, space, type } from '../theme';
import { Bone, BrandScreen, BrandTitle, Empty, Notice, Row, Section, T, s } from '../ui';
import { adminApi } from './adminApi';
import { ActionButton, SwitchRow, TextField, useConfirm } from './parts';

const NUMBER = /^(?=(?:\D*\d){3,})[0-9+()\- ]{3,20}$/;
const MAX = 20;

export function AdminHotlines() {
  const [rows, setRows] = useState<Hotline[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [open, setOpen] = useState<Hotline | 'new' | null>(null);
  const [moving, setMoving] = useState<number | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    setRefreshing(true);
    try { setRows(await adminApi.hotlines()); setError(null); }
    catch (e) { setError(messageOf(e)); }
    finally { setRefreshing(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  async function move(i: number, by: -1 | 1) {
    if (!rows) return;
    const j = i + by;
    if (j < 0 || j >= rows.length) return;
    const next = [...rows];
    [next[i], next[j]] = [next[j], next[i]];
    setRows(next); setMoving(rows[i].id); setMsg(null);
    try { setRows(await adminApi.orderHotlines(next.map((h) => h.id))); }
    catch (e) { setMsg(messageOf(e)); load(); }
    finally { setMoving(null); }
  }

  const shown = rows?.filter((h) => h.active).length ?? 0;
  const unset = rows?.filter((h) => h.placeholder).length ?? 0;
  const top = (
    <View style={s.rowBetween}>
      <BrandTitle title="Hotlines" subtitle={rows ? `${shown} shown to residents${unset ? ` · ${unset} not set yet` : ''}` : 'Numbers residents can call'} />
      <Pressable onPress={() => setOpen('new')} disabled={!!rows && rows.length >= MAX} accessibilityRole="button" accessibilityLabel="Add a hotline"
        style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 6, height: 44, paddingHorizontal: 14, borderRadius: 22, backgroundColor: pressed ? '#E2EAF8' : '#FFFFFF', opacity: rows && rows.length >= MAX ? 0.5 : 1 })}>
        <Ionicons name="add" size={20} color={C.navy} /><Text style={[type.headline, { color: C.navy, fontSize: 15 }]}>Add</Text>
      </Pressable>
    </View>
  );

  return (
    <BrandScreen top={top} onRefresh={load} refreshing={refreshing}>
      {error ? <Notice tone="error" title="Could not load the hotlines" body={error} action="Try again" onAction={load} /> : null}
      {msg ? <Notice tone="error" title="Order not saved" body={msg} /> : null}
      {unset ? <Notice tone="warn" icon="alert-circle-outline" title={`${unset} number${unset > 1 ? 's' : ''} not set yet`} body="Residents see NUMBER NOT SET YET on these. Tap one and enter the confirmed local number." /> : null}
      {!rows && !error ? <Section>{[0, 1, 2].map((i) => <Row key={i} first={i === 0}><Bone w="60%" h={16} /></Row>)}</Section>
        : rows && rows.length === 0 ? <Empty icon="call-outline" title="No hotlines" body="Add the barangay, DRRMO, fire, police and rescue numbers. Residents always see 911 too." />
        : rows ? (
          <Section title="Order residents see">
            {rows.map((h, i) => (
              <Row key={h.id} first={i === 0}>
                <Pressable onPress={() => setOpen(h)} accessibilityRole="button" accessibilityLabel={`Edit ${h.name}, ${h.number}${h.active ? '' : ', hidden'}`} style={{ flex: 1, gap: 2, minWidth: 0 }}>
                  <T v="headline" style={{ fontSize: 15, color: h.active ? C.text : C.muted }} numberOfLines={1}>{h.name}</T>
                  <T v="subhead" style={[s.num, h.placeholder && { color: C.muted }]}>{h.number}</T>
                  <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                    {h.placeholder ? <Tag text="Not set yet" bg={C.amberBg} fg={C.amber} /> : null}
                    {!h.active ? <Tag text="Hidden" bg={C.offlineBg} fg={C.offline} /> : null}
                    {h.note && !h.placeholder ? <T v="caption" numberOfLines={1}>{h.note}</T> : null}
                  </View>
                </Pressable>
                <View style={{ flexDirection: 'row', gap: 4 }}>
                  <Arrow icon="chevron-up" label={`Move ${h.name} up`} disabled={i === 0 || moving != null} onPress={() => move(i, -1)} />
                  <Arrow icon="chevron-down" label={`Move ${h.name} down`} disabled={i === rows.length - 1 || moving != null} onPress={() => move(i, 1)} />
                </View>
              </Row>
            ))}
          </Section>
        ) : null}
      <T v="caption" style={{ marginTop: space.sm }}>911 is always shown at the top for residents and cannot be changed. Changes reach every phone the next time it opens Hotlines.</T>
      {open ? <HotlineEditor row={open === 'new' ? null : open} onClose={() => setOpen(null)} onSaved={() => { setOpen(null); load(); }} /> : null}
    </BrandScreen>
  );
}

const Tag = ({ text, bg, fg }: { text: string; bg: string; fg: string }) => (
  <View style={[s.badge, { backgroundColor: bg, paddingVertical: 2 }]}><Text style={[type.caption, { color: fg, fontWeight: '700' }]}>{text}</Text></View>
);

function Arrow({ icon, label, disabled, onPress }: { icon: 'chevron-up' | 'chevron-down'; label: string; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} hitSlop={4}
      style={({ pressed }) => ({ width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? C.primarySoft : C.bg, opacity: disabled ? 0.35 : 1 })}>
      <Ionicons name={icon} size={20} color={C.primaryDeep} />
    </Pressable>
  );
}

function HotlineEditor({ row, onClose, onSaved }: { row: Hotline | null; onClose: () => void; onSaved: () => void }) {
  const insets = useSafeAreaInsets();
  const [f, setF] = useState({ name: row?.name ?? '', number: row?.placeholder ? '' : row?.number ?? '', note: row?.note ?? '', active: row?.active ?? true });
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<'save' | 'delete' | null>(null);
  const { ask, dialog } = useConfirm();
  const set = (k: 'name' | 'number' | 'note') => (v: string) => { setF((p) => ({ ...p, [k]: v })); setErrs({}); };

  async function save() {
    const e: Record<string, string> = {};
    const name = f.name.trim().replace(/\s+/g, ' '), number = f.number.trim().replace(/\s+/g, ' ');
    if (name.length < 2) e.name = 'Give the hotline a name, at least 2 characters.';
    else if (name.length > 60) e.name = 'Use 60 characters or fewer.';
    if (!NUMBER.test(number)) e.number = 'Use digits, spaces, + ( ) or -, like 911 or 0917 123 4567.';
    if (f.note.length > 80) e.note = 'Use 80 characters or fewer.';
    if (/[<>]/.test(name + f.note)) e.name = 'Remove < and >.';
    setErrs(e);
    if (Object.keys(e).length) return;
    setBusy('save');
    try {
      const body = { name, number, note: f.note.trim(), active: f.active };
      if (row) await adminApi.updateHotline(row.id, body); else await adminApi.createHotline(body);
      onSaved();
    } catch (x) {
      if (x instanceof ApiError && Object.keys(x.errors).length) setErrs(x.errors);
      else setErrs({ form: messageOf(x) });
      setBusy(null);
    }
  }

  async function remove() {
    if (!row) return;
    if (!(await ask({ title: `Delete ${row.name}?`, body: 'Residents will no longer see this number. To keep it but stop showing it, switch off "Show to residents" instead.', action: 'Delete hotline', danger: true }))) return;
    setBusy('delete');
    try { await adminApi.deleteHotline(row.id); onSaved(); }
    catch (x) { setErrs({ form: messageOf(x) }); setBusy(null); }
  }

  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        <View style={{ backgroundColor: C.navy, paddingTop: insets.top + space.smd, paddingBottom: space.md, paddingHorizontal: space.md, flexDirection: 'row', alignItems: 'center', gap: space.smd }}>
          <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="close" size={22} color="#FFFFFF" />
          </Pressable>
          <Text style={[type.title, { color: '#FFFFFF', fontSize: 20, flex: 1 }]} numberOfLines={1} accessibilityRole="header">{row ? 'Edit hotline' : 'Add a hotline'}</Text>
        </View>
        <ScrollView contentContainerStyle={{ padding: space.md, paddingBottom: insets.bottom + space.xl, gap: space.md, width: '100%', maxWidth: 640, alignSelf: 'center' }} keyboardShouldPersistTaps="handled">
          {row?.placeholder ? <Notice tone="warn" icon="alert-circle-outline" title="Placeholder number" body={`This still shows ${row.number}, which is not a real number. Enter the confirmed local number.`} /> : null}
          {errs.form ? <Notice tone="error" title="Not saved" body={errs.form} /> : null}
          <TextField label="Name" value={f.name} onChange={set('name')} error={errs.name} placeholder="Barangay San Roque emergency" autoCapitalize="words" />
          <TextField label="Phone number" value={f.number} onChange={set('number')} error={errs.number} placeholder="0917 123 4567 or (02) 8911 1406" keyboardType="phone-pad" hint="Residents tap it to call" />
          <TextField label="Note (optional)" value={f.note} onChange={set('note')} error={errs.note} placeholder="Open 24 hours, rescue boats" hint={`${f.note.length}/80`} />
          <Section>
            <SwitchRow first title="Show to residents" body="Switch off to keep the number here without showing it" value={f.active} onChange={(v) => setF((p) => ({ ...p, active: v }))} />
          </Section>
          <ActionButton label={row ? 'Save changes' : 'Add hotline'} icon={row ? 'checkmark' : 'add'} onPress={save} busy={busy === 'save'} />
          {row ? <ActionButton label="Delete hotline" kind="danger" icon="trash-outline" onPress={remove} busy={busy === 'delete'} /> : null}
        </ScrollView>
        {dialog}
      </View>
    </Modal>
  );
}
