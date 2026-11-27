// "Tell me when the jeep is near": while a trip is planned, the rider can
// ask for an alert when the next jeepney is a few minutes from the sakayan.
// It uses the jeepney updates the map already gets (no extra data, no GPS).
// Works while the app is open; phones pause apps in the background.
import { useEffect, useRef } from 'react';

// Should we alert now? `etaMin` of the next jeepney, `want` minutes.
export const shouldAlert = (etaMin, want) => want > 0 && etaMin != null && etaMin <= want;

// A short two-tone chime made in the browser (no sound file to download).
export function chime() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    [[880, 0], [1320, 0.18]].forEach(([freq, at]) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, ctx.currentTime + at);
      gain.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + at + 0.35);
      osc.connect(gain).connect(ctx.destination);
      osc.start(ctx.currentTime + at);
      osc.stop(ctx.currentTime + at + 0.4);
    });
    setTimeout(() => ctx.close(), 1000);
  } catch { /* no audio */ }
}

// Asks once for permission to show a system notification (web only).
export async function askNotifications() {
  if (typeof Notification === 'undefined' || Notification.permission !== 'default') return;
  try { await Notification.requestPermission(); } catch { /* ignored */ }
}

// Calls onAlert(jeep) once per jeepney when it comes within `want` minutes.
export function useArrivalAlert({ want, next, etaMin, tripKey, onAlert }) {
  const fired = useRef(new Set());
  const cb = useRef(onAlert);
  cb.current = onAlert;
  // A new trip or a new setting: alert again.
  useEffect(() => { fired.current = new Set(); }, [tripKey, want]);
  useEffect(() => {
    if (!next || !shouldAlert(etaMin, want) || fired.current.has(next.id)) return;
    fired.current.add(next.id);
    cb.current?.(next);
  }, [next?.id, etaMin, want]); // eslint-disable-line react-hooks/exhaustive-deps
}
