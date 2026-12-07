// Keeps the sign-in token between launches: the phone's secure storage on Android, localStorage in the browser preview.
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const KEY = 'sfw.token';
let cached: string | null | undefined;

export async function getToken(): Promise<string | null> {
  if (cached !== undefined) return cached;
  try {
    cached = Platform.OS === 'web' ? globalThis.localStorage?.getItem(KEY) ?? null : await SecureStore.getItemAsync(KEY);
  } catch { cached = null; }
  return cached;
}

export async function setToken(token: string | null) {
  cached = token;
  try {
    if (Platform.OS === 'web') {
      if (token) globalThis.localStorage?.setItem(KEY, token); else globalThis.localStorage?.removeItem(KEY);
    } else if (token) await SecureStore.setItemAsync(KEY, token);
    else await SecureStore.deleteItemAsync(KEY);
  } catch { /* storage unavailable: the session lasts until the app closes */ }
}

/** Small saved copies of server data (the hotline list), so they still show with no signal. */
export async function getCache<T>(key: string): Promise<T | null> {
  try {
    const raw = Platform.OS === 'web' ? globalThis.localStorage?.getItem(`sfw.${key}`) ?? null : await SecureStore.getItemAsync(`sfw_${key}`);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch { return null; }
}

export async function setCache(key: string, value: unknown) {
  try {
    const raw = JSON.stringify(value);
    if (Platform.OS === 'web') globalThis.localStorage?.setItem(`sfw.${key}`, raw);
    else await SecureStore.setItemAsync(`sfw_${key}`, raw);
  } catch { /* no room or no storage: the app falls back to the built-in list */ }
}
