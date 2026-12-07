import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { api, ApiError, messageOf, type Device, type Problem } from './api';

export interface Feed {
  devices: Device[] | null;
  error: string | null;
  /** why the last refresh failed: the phone is offline, the server is not answering, or the server errored */
  problem: Problem | null;
  updatedAt: number | null;
  refreshing: boolean;
  refresh: () => void;
}

/**
 * The walls, reloaded every 10 seconds while the app is open. On a failed refresh the last data stays on screen
 * with the problem beside it, so a dropped signal never blanks the dashboard.
 */
export function useFeed(everyMs = 10_000): Feed {
  const [devices, setDevices] = useState<Device[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const busy = useRef(false);

  const load = useCallback(async (manual = false) => {
    if (busy.current) return;
    busy.current = true;
    if (manual) setRefreshing(true);
    try {
      setDevices(await api.devices());
      setError(null); setProblem(null);
      setUpdatedAt(Date.now());
    } catch (e) {
      // a signed-out session is handled by the app shell
      if (!(e instanceof ApiError && (e.problem === 'auth' || e.problem === 'password'))) {
        setError(messageOf(e));
        setProblem(e instanceof ApiError ? e.problem : 'network');
      }
    } finally {
      busy.current = false;
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(() => { if (AppState.currentState === 'active') load(); }, everyMs);
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active') load(); });
    return () => { clearInterval(t); sub.remove(); };
  }, [load, everyMs]);

  return { devices, error, problem, updatedAt, refreshing, refresh: () => load(true) };
}
