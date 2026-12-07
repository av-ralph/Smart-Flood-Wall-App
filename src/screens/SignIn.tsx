import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useState, type ComponentProps, type ReactNode } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api, API_URL, ApiError, cleanPassword, messageOf, type User } from '../api';
import { C, space, type } from '../theme';
import { Button, Notice, T, s, type IconName } from '../ui';
import { setToken } from '../storage';
import { WaveMark } from './WaveMark';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function Field({ label, error, action, children }: { label: string; error?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <View style={{ gap: 6 }}>
      <View style={s.rowBetween}>
        <T v="subhead" style={{ color: C.text, fontWeight: '600' }}>{label}</T>
        {action}
      </View>
      {children}
      {error ? <Text style={s.err} accessibilityRole="alert">{error}</Text> : null}
    </View>
  );
}

/** The logo's own navy, behind the brand header. */
const NAVY = '#011B5D';

/** A labelled text box with a leading icon and a placeholder; its border turns blue with a soft ring while typing. */
function IconField({ label, icon, error, action, trailing, ...input }: {
  label: string; icon: IconName; error?: string; action?: ReactNode; trailing?: ReactNode;
} & ComponentProps<typeof TextInput>) {
  const [focus, setFocus] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <View style={s.rowBetween}>
        <Text style={[type.caption, { fontSize: 13, color: C.text, fontWeight: '600' }]}>{label}</Text>
        {action}
      </View>
      <View style={[
        { flexDirection: 'row', alignItems: 'center', gap: 10, height: 52, paddingLeft: 14, paddingRight: trailing ? 4 : 14, borderRadius: 14, borderWidth: 1, borderColor: '#DCE5F2', backgroundColor: '#F8FAFD' },
        focus && { borderColor: C.primary, backgroundColor: C.surface, boxShadow: '0 0 0 4px rgba(37, 99, 235, 0.12)' },
        error ? { borderColor: C.red, backgroundColor: C.surface } : null,
      ]}>
        <Ionicons name={icon} size={18} color={error ? C.red : focus ? C.primary : '#8A9AB0'} />
        <TextInput placeholderTextColor="#9AA8BC" {...input} accessibilityLabel={input.accessibilityLabel ?? label}
          onFocus={(e) => { setFocus(true); input.onFocus?.(e); }} onBlur={(e) => { setFocus(false); input.onBlur?.(e); }}
          style={{ flex: 1, minWidth: 0, fontSize: 16, color: C.text, height: '100%', outlineStyle: 'none' } as never} />
        {trailing}
      </View>
      {error ? <Text style={s.err} accessibilityRole="alert">{error}</Text> : null}
    </View>
  );
}

/** Admin sign-in. Residents never see this: they use the app without an account. */
export function SignIn({ onIn, onBack }: { onIn: (u: User) => void; onBack: () => void }) {
  const insets = useSafeAreaInsets();
  const [f, setF] = useState({ email: '', password: '' });
  const [show, setShow] = useState(false);
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [form, setForm] = useState<{ message: string; problem?: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const set = (k: keyof typeof f) => (v: string) => { setF((p) => ({ ...p, [k]: v })); setErrs({}); setForm(null); };

  async function submit() {
    const e: Record<string, string> = {};
    const email = f.email.trim();
    if (!EMAIL.test(email)) e.email = 'Enter the email address of your admin account.';
    if (!f.password) e.password = 'Enter your password.';
    setErrs(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    const sent = cleanPassword(f.password);
    try {
      const u = await api.login(email, f.password);
      if (u.role !== 'admin') {
        // older resident accounts still exist on the server; residents no longer need one
        await setToken(null);
        setForm({ message: 'This is not an admin account. Residents do not need to sign in: go back to see the water levels.' });
        return;
      }
      onIn(u);
    } catch (x) {
      if (x instanceof ApiError && Object.keys(x.errors).length) setErrs(x.errors);
      else {
        const wrong = x instanceof ApiError && x.status === 401;
        // a saved (autofilled) password or a capital letter are the usual reasons; say how to check
        // what this phone actually sent, shown only here on the phone: length, first letter, unusual characters
        const unusual = [...sent].filter((ch) => !/[A-Za-z0-9!-/:-@[-`{-~]/.test(ch)).map((ch) => (ch === ' ' ? 'a space' : `U+${ch.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')}`));
        const check = `Sent ${sent.length} characters, starting with ${/[A-Z]/.test(sent[0] ?? '') ? 'a capital' : /[a-z]/.test(sent[0] ?? '') ? 'a lowercase letter' : 'a non-letter'}${unusual.length ? `, with unusual characters: ${unusual.join(', ')}` : ', no unusual characters'}.`;
        setForm({ message: wrong ? `${messageOf(x)}. Passwords are case-sensitive: tap the eye icon to see exactly what is typed. ${check}` : messageOf(x), problem: x instanceof ApiError ? x.problem : undefined });
      }
      setF((p) => ({ ...p, password: '' }));
    } finally { setBusy(false); }
  }

  const forgot = () => Alert.alert('Forgot your password?', 'Ask another admin to set a temporary password for you (Users tab). You will choose your own the next time you sign in.');
  const eye = (
    <Pressable onPress={() => setShow(!show)} accessibilityRole="button" accessibilityLabel={show ? 'Hide password' : 'Show password'} hitSlop={6}
      style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name={show ? 'eye-off-outline' : 'eye-outline'} size={20} color={C.muted} />
    </Pressable>
  );
  const formTitle = form?.problem === 'offline' ? 'No internet on this phone' : form?.problem === 'network' ? 'Server unavailable' : 'Could not sign in';

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <StatusBar style="light" />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, paddingBottom: insets.bottom + space.lg }} keyboardShouldPersistTaps="handled" bounces={false}>
          {/* navy header: back to the public dashboard, then the shield badge */}
          <View style={{ backgroundColor: NAVY, paddingTop: insets.top + space.smd, paddingHorizontal: space.md, paddingBottom: 96 }}>
            <Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel="Back to the water levels"
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', height: 40, paddingHorizontal: 12, borderRadius: 20, backgroundColor: pressed ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.12)' })}>
              <Ionicons name="arrow-back" size={18} color="#FFFFFF" />
              <Text style={[type.subhead, { color: '#FFFFFF', fontWeight: '600' }]}>Water levels</Text>
            </Pressable>
            <View style={{ alignItems: 'center', marginTop: space.lg, gap: 10 }}>
              <View>
                <View style={{ borderRadius: 18, boxShadow: '0 8px 24px rgba(0, 0, 0, 0.28)' }}><WaveMark size={64} /></View>
                <View style={{ position: 'absolute', right: -8, bottom: -8, width: 30, height: 30, borderRadius: 15, backgroundColor: C.primary, borderWidth: 3, borderColor: NAVY, alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name="shield-checkmark" size={15} color="#FFFFFF" />
                </View>
              </View>
              <Text style={[type.caption, { color: '#9DB6E6', fontWeight: '700', letterSpacing: 1.2, marginTop: 6 }]}>SMART FLOOD WATCH</Text>
            </View>
          </View>

          {/* the card overlaps the header */}
          <View style={{ paddingHorizontal: space.md, marginTop: -72 }}>
            <View style={{ width: '100%', maxWidth: 440, alignSelf: 'center', backgroundColor: C.surface, borderRadius: 24, padding: 22, gap: 16, boxShadow: '0 16px 40px rgba(1, 27, 93, 0.14), 0 2px 6px rgba(1, 27, 93, 0.06)' }}>
              <View style={{ gap: 4 }}>
                <Text style={[type.title, { fontSize: 22, lineHeight: 28 }]} accessibilityRole="header">Admin sign in</Text>
                <T v="subhead">Manage the sensors, alert rules and admin accounts.</T>
              </View>
              <IconField label="Email" icon="mail-outline" error={errs.email} value={f.email} onChangeText={set('email')} placeholder="admin@example.com"
                autoCapitalize="none" autoCorrect={false} autoComplete="email" keyboardType="email-address" textContentType="username" returnKeyType="next" />
              <IconField label="Password" icon="lock-closed-outline" error={errs.password} value={f.password} onChangeText={set('password')} placeholder="Enter your password"
                secureTextEntry={!show} autoCapitalize="none" autoCorrect={false} autoComplete="off" importantForAutofill="no" textContentType="password" spellCheck={false} onSubmitEditing={submit} returnKeyType="go" trailing={eye}
                action={<Pressable onPress={forgot} accessibilityRole="button" hitSlop={8}><Text style={[type.caption, { fontSize: 13, color: C.primary, fontWeight: '600' }]}>Forgot password?</Text></Pressable>} />
              {form ? <Notice tone={form.problem === 'offline' ? 'warn' : 'error'} icon={form.problem === 'offline' ? 'wifi-outline' : form.problem === 'network' ? 'cloud-offline-outline' : 'alert-circle'} title={formTitle} body={form.message} /> : null}
              <Pressable onPress={submit} disabled={busy} accessibilityRole="button" accessibilityLabel="Sign in" accessibilityState={{ busy }}
                style={({ pressed }) => ({ height: 52, borderRadius: 14, backgroundColor: pressed ? C.primaryDeep : C.primary, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, boxShadow: '0 8px 20px rgba(37, 99, 235, 0.28)', opacity: busy ? 0.7 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] })}>
                {busy ? <ActivityIndicator color="#FFFFFF" /> : <><Text style={[type.headline, { color: '#FFFFFF' }]}>Sign in</Text><Ionicons name="arrow-forward" size={18} color="#FFFFFF" /></>}
              </Pressable>
            </View>

            <View style={{ width: '100%', maxWidth: 440, alignSelf: 'center', flexDirection: 'row', gap: 10, alignItems: 'flex-start', marginTop: space.md, padding: 14, borderRadius: 16, backgroundColor: C.primarySoft }}>
              <Ionicons name="people-outline" size={18} color={C.primaryDeep} style={{ marginTop: 1 }} />
              <Text style={[type.subhead, { flex: 1, color: C.primaryDeep }]}>Residents do not need an account. The water levels, history and hotlines are open to everyone.</Text>
            </View>
            <T v="caption" style={{ textAlign: 'center', marginTop: space.md }}>Server: {API_URL.replace(/^https?:\/\//, '').replace(/\/api$/, '')}</T>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

/** Accounts made by an admin start with a temporary password; the server asks for a new one before anything else. */
export function NewPassword({ user, onDone, onSignOut }: { user: User; onDone: () => void; onSignOut: () => void }) {
  const insets = useSafeAreaInsets();
  const [f, setF] = useState({ current: '', next: '', again: '' });
  const [err, setErr] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  async function save() {
    const e: Record<string, string> = {};
    if (!f.current) e.current = 'Enter the temporary password you were given.';
    // the same rule the server applies (server/src/rules.ts passwordProblem); the server checks it again
    if (f.next.length < 10) e.next = 'Use at least 10 characters.';
    else if (!/[A-Za-z]/.test(f.next) || !/\d/.test(f.next)) e.next = 'Use both letters and numbers.';
    else if (f.next === f.current) e.next = 'Choose a password different from the temporary one.';
    if (f.again !== f.next) e.again = 'The two passwords do not match.';
    setErr(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try { await api.changePassword(f.current, f.next); onDone(); }
    catch (x) { setErr({ form: messageOf(x) }); }
    finally { setBusy(false); }
  }

  const field = (k: 'current' | 'next' | 'again', label: string) => (
    <Field label={label} error={err[k]}>
      <TextInput style={[s.input, err[k] && { borderColor: C.red }]} value={f[k]} secureTextEntry accessibilityLabel={label}
        placeholder={k === 'current' ? 'The password you were given' : k === 'next' ? 'At least 10 letters and numbers' : 'Type it once more'} placeholderTextColor="#9AA8BC"
        onChangeText={(v) => { setF({ ...f, [k]: v }); setErr({}); }} autoComplete={k === 'current' ? 'password' : 'new-password'} />
    </Field>
  );

  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={[s.screen, { paddingTop: insets.top + space.xl, maxWidth: 440 }]} keyboardShouldPersistTaps="handled">
      <T v="title" accessibilityRole="header">Choose your password</T>
      <T v="subhead" style={{ marginTop: space.xs, marginBottom: space.lg }}>Hi {user.name}. Your admin gave you a temporary password. Choose your own to continue: at least 10 characters, with letters and numbers.</T>
      <View style={{ gap: space.md }}>
        {field('current', 'Temporary password')}
        {field('next', 'New password')}
        {field('again', 'New password again')}
        {err.form ? <Notice tone="error" title="Could not change the password" body={err.form} /> : null}
        <Button label="Save password" onPress={save} busy={busy} />
        <Button label="Sign out" variant="secondary" onPress={onSignOut} />
      </View>
    </ScrollView>
  );
}
