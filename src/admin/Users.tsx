import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ApiError, messageOf, type User } from '../api';
import { dateTime } from '../format';
import { C, space, type } from '../theme';
import { Bone, BrandScreen, BrandTitle, Empty, Notice, Row, Section, Segmented, T, s } from '../ui';
import { adminApi, type UserRow } from './adminApi';
import { ActionButton, TextField, useConfirm } from './parts';

type Filter = 'all' | 'active' | 'disabled' | 'admins';
// residents use the app without an account; a non-admin account here is an old sign-up or a former admin and cannot sign in
const ROLE: Record<UserRow['role'], string> = { admin: 'Admin', operator: 'Operator', viewer: 'No access' };

export function AdminUsers({ me, now }: { me: User; now: number }) {
  const [rows, setRows] = useState<UserRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [open, setOpen] = useState<UserRow | null>(null);
  const [adding, setAdding] = useState(false);

  const load = useCallback(async () => {
    setRefreshing(true);
    try { setRows(await adminApi.users()); setError(null); }
    catch (e) { setError(messageOf(e)); }
    finally { setRefreshing(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  // the first admin account (from server/.env) is protected on the server too
  const primaryId = useMemo(() => (rows ?? []).filter((r) => r.role === 'admin').reduce<number | null>((m, r) => (m == null || r.id < m ? r.id : m), null), [rows]);
  const shown = (rows ?? []).filter((r) => {
    const text = `${r.name} ${r.email} ${r.phone ?? ''}`.toLowerCase();
    if (q.trim() && !text.includes(q.trim().toLowerCase())) return false;
    return filter === 'all' || (filter === 'active' ? r.active : filter === 'disabled' ? !r.active : r.role === 'admin');
  });
  const residents = (rows ?? []).filter((r) => r.role !== 'admin');

  const top = (
    <>
      <View style={s.rowBetween}>
        <BrandTitle title="Admins" subtitle={rows ? `${rows.length - residents.length} admin accounts · residents need none` : 'Accounts that can sign in'} />
        {me.is_super ? (
          <Pressable onPress={() => setAdding(true)} accessibilityRole="button" accessibilityLabel="Add an admin"
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 6, height: 44, paddingHorizontal: 14, borderRadius: 22, backgroundColor: pressed ? '#E2EAF8' : '#FFFFFF' })}>
            <Ionicons name="person-add-outline" size={18} color={C.navy} /><Text style={[type.headline, { color: C.navy, fontSize: 15 }]}>Admin</Text>
          </Pressable>
        ) : null}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: space.md, height: 48, paddingHorizontal: 14, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.12)' }}>
        <Ionicons name="search" size={18} color={C.onNavy} />
        <TextInput value={q} onChangeText={setQ} placeholder="Search name, email or phone" placeholderTextColor="#93A9D6" accessibilityLabel="Search users"
          autoCapitalize="none" autoCorrect={false} style={{ flex: 1, minWidth: 0, color: '#FFFFFF', fontSize: 16, height: '100%', outlineStyle: 'none' } as never} />
        {q ? <Pressable onPress={() => setQ('')} accessibilityRole="button" accessibilityLabel="Clear search" hitSlop={10}><Ionicons name="close-circle" size={18} color={C.onNavy} /></Pressable> : null}
      </View>
    </>
  );

  return (
    <BrandScreen top={top} onRefresh={load} refreshing={refreshing}>
      <Segmented value={filter} onChange={setFilter} options={[{ id: 'all', label: 'All' }, { id: 'active', label: 'Active' }, { id: 'disabled', label: 'Disabled' }, { id: 'admins', label: 'Admins' }]} />
      <View style={{ height: space.md }} />
      {error ? <Notice tone="error" title="Could not load users" body={error} action="Try again" onAction={load} /> : null}
      {!rows && !error ? <Section>{[0, 1, 2, 3].map((i) => <Row key={i} first={i === 0}><Bone w="60%" h={16} /><Bone w={60} h={16} /></Row>)}</Section>
        : rows && shown.length === 0 ? <Empty icon="people-outline" title={q || filter !== 'all' ? 'No matching users' : 'No users yet'} body={q || filter !== 'all' ? 'Try another search or filter.' : 'Add an admin with the Admin button.'} />
        : rows ? (
          <Section>
            {shown.map((r, i) => (
              <Row key={r.id} first={i === 0} onPress={() => setOpen(r)} label={`${r.name}, ${ROLE[r.role]}, ${r.active ? 'active' : 'disabled'}. Open details.`}>
                <View style={[s.alertIcon, { backgroundColor: r.active ? C.primarySoft : C.offlineBg, borderRadius: 20 }]}>
                  <Text style={[type.headline, { color: r.active ? C.primaryDeep : C.offline, fontSize: 15 }]}>{initials(r.name)}</Text>
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <T v="headline" style={{ fontSize: 15 }} numberOfLines={1}>{r.name}{r.id === me.id ? ' (you)' : ''}</T>
                  <T v="caption" numberOfLines={1}>{r.email}</T>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <Tag text={r.is_super ? 'Super admin' : ROLE[r.role]} tone={r.is_super ? 'super' : r.role === 'admin' ? 'admin' : 'plain'} />
                  {!r.active ? <Tag text="Disabled" tone="off" /> : null}
                </View>
              </Row>
            ))}
          </Section>
        ) : null}
      {adding ? <AddAdmin onClose={() => setAdding(false)} onAdded={(r) => { setRows((p) => (p ? [...p, r] : [r])); setAdding(false); }} /> : null}
      {open ? <UserSheet row={open} me={me} primary={open.id === primaryId} now={now} onClose={() => setOpen(null)}
        onChanged={(r) => { setRows((p) => (p ? (r ? p.map((x) => (x.id === r.id ? r : x)) : p.filter((x) => x.id !== open.id)) : p)); if (r) setOpen(r); else setOpen(null); }} /> : null}
    </BrandScreen>
  );
}

const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('') || '?';

function Tag({ text, tone }: { text: string; tone: 'super' | 'admin' | 'plain' | 'off' }) {
  const c = tone === 'super' ? { bg: '#011B5D', fg: '#FFFFFF' } : tone === 'admin' ? { bg: C.primarySoft, fg: C.primaryDeep } : tone === 'off' ? { bg: C.redBg, fg: C.red } : { bg: C.bg, fg: C.muted };
  return <View style={[s.badge, { backgroundColor: c.bg, paddingVertical: 2 }]}><Text style={[type.caption, { color: c.fg, fontWeight: '700' }]}>{text}</Text></View>;
}

function UserSheet({ row, me, primary, now, onClose, onChanged }: { row: UserRow; me: User; primary: boolean; now: number; onClose: () => void; onChanged: (r: UserRow | null) => void }) {
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ tone: 'info' | 'error'; text: string } | null>(null);
  const { ask, dialog } = useConfirm();
  const self = row.id === me.id;
  // the server refuses these too; hiding them keeps the screen honest
  const locked = !me.is_super ? 'Only the super admin (admin@floodwall.local) can add admins, set temporary passwords, or turn off and remove accounts.'
    : self ? 'This is your own account. Change your password on the System tab.'
    : primary ? 'This is the super admin account. It cannot be disabled, demoted or removed.' : null;
  const [temp, setTemp] = useState('');
  const [tempErr, setTempErr] = useState<string | null>(null);

  async function role() {
    const toAdmin = row.role !== 'admin';
    const ok = await ask(toAdmin
      ? { title: `Make ${row.name} an admin?`, body: 'They will open the Admin Dashboard and can change devices, alert rules and every account except the primary admin.', action: 'Make admin' }
      : { title: `Remove admin rights from ${row.name}?`, body: 'They can no longer sign in. The water levels stay open to them like to everyone else.', action: 'Remove admin rights', danger: true });
    if (!ok) return;
    setBusy('role');
    try { onChanged(await adminApi.setRole(row.id, toAdmin ? 'admin' : 'viewer')); setMsg({ tone: 'info', text: toAdmin ? 'Now an admin. They see the Admin Dashboard at their next sign-in.' : 'Admin rights removed. They can no longer sign in.' }); }
    catch (e) { setMsg({ tone: 'error', text: messageOf(e) }); }
    finally { setBusy(null); }
  }

  async function reset() {
    const p = passwordIssue(temp, row.email);
    if (p) { setTempErr(p); return; }
    if (!(await ask({ title: `Set a temporary password for ${row.name}?`, body: 'Their current password stops working. Give them the temporary one in person or by text; the app makes them choose their own when they sign in.', action: 'Set password' }))) return;
    setBusy('reset');
    try { onChanged(await adminApi.resetPassword(row.id, temp)); setTemp(''); setMsg({ tone: 'info', text: 'Temporary password set. They choose their own at the next sign-in.' }); }
    catch (e) { setMsg({ tone: 'error', text: messageOf(e) }); }
    finally { setBusy(null); }
  }

  async function toggle() {
    const on = !row.active;
    if (!on && !(await ask({ title: `Disable ${row.name}?`, body: 'They are signed out and cannot sign in until you turn the account back on. Nothing is deleted.', action: 'Disable account', danger: true }))) return;
    setBusy('active');
    try { onChanged(await adminApi.setActive(row.id, on)); setMsg({ tone: 'info', text: on ? 'Account turned on. They can sign in again.' : 'Account disabled.' }); }
    catch (e) { setMsg({ tone: 'error', text: messageOf(e) }); }
    finally { setBusy(null); }
  }

  async function remove() {
    if (!(await ask({ title: `Remove ${row.name}?`, body: `This permanently deletes the account for ${row.email}. This cannot be undone.`, action: 'Remove account', danger: true, typeToConfirm: 'DELETE' }))) return;
    setBusy('delete');
    try { await adminApi.deleteUser(row.id); onChanged(null); }
    catch (e) { setMsg({ tone: 'error', text: messageOf(e) }); setBusy(null); }
  }

  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        <View style={{ backgroundColor: C.navy, paddingTop: insets.top + space.smd, paddingBottom: space.lg, paddingHorizontal: space.md, gap: space.md }}>
          <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="close" size={22} color="#FFFFFF" />
          </Pressable>
          <View style={[s.rowCenterStart, { gap: space.smd }]}>
            <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' }}>
              <Text style={[type.title, { color: '#FFFFFF', fontSize: 20 }]}>{initials(row.name)}</Text>
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={[type.title, { color: '#FFFFFF', fontSize: 20 }]} numberOfLines={1} accessibilityRole="header">{row.name}</Text>
              <Text style={[type.subhead, { color: C.onNavy }]} numberOfLines={1}>{ROLE[row.role]} · {row.active ? 'Active' : 'Disabled'}</Text>
            </View>
          </View>
        </View>
        <ScrollView contentContainerStyle={{ padding: space.md, paddingBottom: insets.bottom + space.xl, gap: space.md, width: '100%', maxWidth: 640, alignSelf: 'center' }}>
          {msg ? <Notice tone={msg.tone} title={msg.tone === 'error' ? 'Not changed' : 'Done'} body={msg.text} /> : null}
          <Section>
            <Detail first label="Email" value={row.email} />
            <Detail label="Phone" value={row.phone ?? 'Not given'} />
            <Detail label="Role" value={row.is_super ? 'Super admin' : ROLE[row.role]} />
            <Detail label="Created" value={dateTime(row.created_at, now)} />
            <Detail label="Last sign-in" value={row.last_login_at ? dateTime(row.last_login_at, now) : 'Never'} />
          </Section>
          {locked ? <Notice tone="info" icon="lock-closed-outline" title="No changes here" body={locked} /> : (
            <View style={{ gap: space.smd }}>
              <ActionButton label={row.role === 'admin' ? 'Remove admin rights' : 'Make admin'} kind="secondary" icon={row.role === 'admin' ? 'person-outline' : 'shield-checkmark-outline'} onPress={role} busy={busy === 'role'} />
              <Section title="Temporary password">
                <View style={{ padding: space.md, gap: space.sm }}>
                  <T v="caption" style={{ fontSize: 13 }}>For someone who forgot theirs: at least 10 characters, letters and numbers.</T>
                  <TextField label="New temporary password" value={temp} onChange={(v) => { setTemp(v); setTempErr(null); }} error={tempErr ?? undefined} autoCapitalize="none" autoCorrect={false} placeholder="At least 10 letters and numbers" />
                  <ActionButton label="Set temporary password" kind="secondary" icon="key-outline" onPress={reset} busy={busy === 'reset'} />
                </View>
              </Section>
              <ActionButton label={row.active ? 'Disable account' : 'Turn account on'} kind="secondary" icon={row.active ? 'pause-circle-outline' : 'play-circle-outline'} onPress={toggle} busy={busy === 'active'} />
              <ActionButton label="Remove account" kind="danger" icon="trash-outline" onPress={remove} busy={busy === 'delete'} />
            </View>
          )}
        </ScrollView>
        {dialog}
      </View>
    </Modal>
  );
}

/** The server's password rule (server/src/rules.ts passwordProblem); the server checks it again. */
export function passwordIssue(p: string, email?: string) {
  if (p.length < 10) return 'Use at least 10 characters.';
  if (p.length > 72) return 'Use 72 characters or fewer.';
  if (!/[A-Za-z]/.test(p) || !/\d/.test(p)) return 'Use both letters and numbers.';
  const local = email?.split('@')[0]?.toLowerCase();
  if (local && local.length >= 4 && p.toLowerCase().includes(local)) return 'Do not use the email name in the password.';
  return null;
}

function AddAdmin({ onClose, onAdded }: { onClose: () => void; onAdded: (r: UserRow) => void }) {
  const insets = useSafeAreaInsets();
  const [f, setF] = useState({ name: '', email: '', password: '' });
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (v: string) => { setF((p) => ({ ...p, [k]: v })); setErrs({}); };

  async function save() {
    const e: Record<string, string> = {};
    if (f.name.trim().length < 2) e.name = 'Enter their name.';
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email.trim())) e.email = 'Enter a valid email address.';
    const p = passwordIssue(f.password, f.email.trim());
    if (p) e.password = p;
    setErrs(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try { onAdded(await adminApi.createAdmin(f.name, f.email, f.password)); }
    catch (x) { if (x instanceof ApiError && Object.keys(x.errors).length) setErrs(x.errors); else setErrs({ form: messageOf(x) }); }
    finally { setBusy(false); }
  }

  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        <View style={{ backgroundColor: C.navy, paddingTop: insets.top + space.smd, paddingBottom: space.md, paddingHorizontal: space.md, flexDirection: 'row', alignItems: 'center', gap: space.smd }}>
          <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="close" size={22} color="#FFFFFF" />
          </Pressable>
          <Text style={[type.title, { color: '#FFFFFF', fontSize: 20, flex: 1 }]} accessibilityRole="header">Add an admin</Text>
        </View>
        <ScrollView contentContainerStyle={{ padding: space.md, paddingBottom: insets.bottom + space.xl, gap: space.md, width: '100%', maxWidth: 640, alignSelf: 'center' }} keyboardShouldPersistTaps="handled">
          <T v="subhead" style={{ color: C.text }}>Admins open the Admin Dashboard after signing in. Give them the temporary password yourself; the app makes them choose their own at the first sign-in. Residents do not need an account.</T>
          {errs.form ? <Notice tone="error" title="Not added" body={errs.form} /> : null}
          <TextField label="Name" value={f.name} onChange={set('name')} error={errs.name} placeholder="Juan dela Cruz" autoCapitalize="words" />
          <TextField label="Email" value={f.email} onChange={set('email')} error={errs.email} autoCapitalize="none" keyboardType="email-address" autoCorrect={false} placeholder="name@example.com" />
          <TextField label="Temporary password" value={f.password} onChange={set('password')} error={errs.password} autoCapitalize="none" autoCorrect={false} hint="At least 10 characters, letters and numbers" placeholder="Give this to them in person" />
          <ActionButton label="Add admin" icon="person-add-outline" onPress={save} busy={busy} />
        </ScrollView>
      </View>
    </Modal>
  );
}

const Detail = ({ label, value, first }: { label: string; value: string; first?: boolean }) => (
  <Row first={first}>
    <T v="subhead">{label}</T>
    <T v="body" style={{ flexShrink: 1, textAlign: 'right' }} selectable>{value}</T>
  </Row>
);
