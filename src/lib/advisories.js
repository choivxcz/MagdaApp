// Service advisories (schema section 18): short notices from the admin —
// flood, road closed, fare change, no trips — shown as a banner on the map
// and the Drive tab. Checked every 10 minutes while the app is open (20 with
// Data saver); each check is a few hundred bytes.
import { useEffect, useSyncExternalStore } from 'react';
import { supabase } from './supabase.js';
import { isDataSaver } from './prefs.js';
import { t, currentLanguage } from './i18n.js';

const KEY = 'sakay:advisories:v1';
const HIDDEN_KEY = 'sakay:advisories-hidden:v1';
const EVERY_MS = 10 * 60 * 1000;

export const ADVISORY_KINDS = {
  get flood() { return { label: t('Flood'), icon: 'rain' }; },
  get road() { return { label: t('Road closed / road works'), icon: 'road' }; },
  get traffic() { return { label: t('Heavy traffic'), icon: 'clock' }; },
  get fare() { return { label: t('Fare change'), icon: 'fare' }; },
  get no_trips() { return { label: t('No trips'), icon: 'stop' }; },
  get weather() { return { label: t('Weather'), icon: 'storm' }; },
  get other() { return { label: t('Notice'), icon: 'info' }; },
};
export const ADVISORY_LEVELS = {
  get info() { return t('Info'); },
  get warning() { return t('Warning'); },
  get urgent() { return t('Urgent'); },
};

const read = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem(key) || 'null') ?? fallback; } catch { return fallback; }
};
const write = (key, value) => {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage off */ }
};

let state = { list: read(KEY, { list: [] }).list ?? [], at: read(KEY, { at: 0 }).at ?? 0, hidden: read(HIDDEN_KEY, []) };
const listeners = new Set();
const emit = () => listeners.forEach((l) => l());
let loading = null;

export async function refreshAdvisories() {
  if (!supabase) return;
  loading ??= (async () => {
    try {
      const { data, error } = await supabase.rpc('active_advisories');
      if (error) throw error;
      const list = Array.isArray(data) ? data : [];
      // Forget hidden ids that are no longer running.
      const ids = new Set(list.map((a) => a.id));
      state = { ...state, list, at: Date.now(), hidden: state.hidden.filter((id) => ids.has(id)) };
      write(KEY, { list, at: state.at });
      write(HIDDEN_KEY, state.hidden);
      emit();
    } catch { /* keep what we have (or nothing before setup:db) */ }
    loading = null;
  })();
  return loading;
}

export function hideAdvisory(id) {
  state = { ...state, hidden: [...new Set([...state.hidden, id])] };
  write(HIDDEN_KEY, state.hidden);
  emit();
}

// Running advisories the rider hasn't closed, most urgent first.
export function visibleAdvisories(list, hidden, nowSec = Date.now() / 1000) {
  return list.filter((a) => a.until > nowSec && !hidden.includes(a.id));
}

// The message in the app's language, or the main one if none was written.
export function advisoryText(a, lang = currentLanguage()) {
  return (lang === 'tl' && a.tl) || (lang === 'ceb' && a.ceb) || a.msg;
}

export function useAdvisories() {
  const snap = useSyncExternalStore((cb) => { listeners.add(cb); return () => listeners.delete(cb); }, () => state);
  useEffect(() => {
    if (!supabase) return undefined;
    const every = () => EVERY_MS * (isDataSaver() ? 2 : 1);
    const check = () => {
      if (document.visibilityState === 'visible' && navigator.onLine !== false && Date.now() - state.at >= every()) refreshAdvisories();
    };
    check();
    const timer = setInterval(check, 60 * 1000);
    document.addEventListener('visibilitychange', check);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', check); };
  }, []);
  return visibleAdvisories(snap.list, snap.hidden);
}

// ----- Admin -----
export async function adminAdvisories() {
  const { data, error } = await supabase.rpc('admin_advisories');
  if (error) throw error;
  return data ?? [];
}

export async function adminSaveAdvisory({ id = null, kind, level, message, messageTl, messageCeb, startsAt, endsAt }) {
  const { data, error } = await supabase.rpc('admin_save_advisory', {
    p_id: id, p_kind: kind, p_level: level, p_message: message, p_message_tl: messageTl || null, p_message_ceb: messageCeb || null,
    p_starts_at: startsAt || null, p_ends_at: endsAt,
  });
  if (error) throw error;
  await refreshAdvisories();
  return data;
}

export async function adminEndAdvisory(id) {
  const { error } = await supabase.rpc('admin_end_advisory', { p_id: id });
  if (error) throw error;
  await refreshAdvisories();
}
