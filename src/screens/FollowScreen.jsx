// What family sees when a rider shares their trip live (#/follow/<token>):
// the rider's spot on the map, where they're going, and when it was last
// updated. No sign-in needed. Checks for a new spot every 20 seconds.
import { useEffect, useMemo, useState } from 'react';
import MapView from '../components/MapView.jsx';
import Icon, { Logo } from '../components/Icon.jsx';
import { getLiveShare } from '../lib/rides.js';
import { distanceMeters } from '../lib/geo.js';
import { fmtMeters } from '../lib/planner.js';
import { useNightMap } from '../lib/prefs.js';
import { t } from '../lib/i18n.js';

const POLL_MS = 20000;
const agoText = (date) => {
  const s = Math.max(0, Math.round((Date.now() - date.getTime()) / 1000));
  return s < 60 ? t('{n} s ago', { n: s }) : t('{n} min ago', { n: Math.round(s / 60) });
};

export default function FollowScreen({ token, route }) {
  const [share, setShare] = useState(undefined); // undefined = loading, null = not found
  const [error, setError] = useState('');
  const [map, setMap] = useState(null);
  const [, tick] = useState(0);
  const night = useNightMap();

  useEffect(() => {
    let alive = true;
    const load = async () => {
      if (document.hidden) return;
      try {
        const s = await getLiveShare(token);
        if (alive) { setShare(s); setError(''); }
      } catch (e) {
        if (alive) setError(e.message);
      }
    };
    load();
    const id = setInterval(load, POLL_MS);
    const clock = setInterval(() => tick((n) => n + 1), 5000);
    const onVisible = () => { if (!document.hidden) load(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { alive = false; clearInterval(id); clearInterval(clock); document.removeEventListener('visibilitychange', onVisible); };
  }, [token]);

  // Keep the rider (and the destination) in view.
  const key = share?.point ? share.point.map((n) => n.toFixed(4)).join(',') : '';
  useEffect(() => {
    if (!map || !share?.point) return;
    const pts = [share.point, ...(share.dest ? [share.dest.point] : [])];
    const xs = pts.map((p) => p[0]);
    const ys = pts.map((p) => p[1]);
    map.fitBounds([[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]], { padding: 70, maxZoom: 16, duration: 800 });
  }, [map, key]); // eslint-disable-line react-hooks/exhaustive-deps

  const left = useMemo(() => (share?.point && share.dest ? distanceMeters(share.point, share.dest.point) : null), [share]);
  const arrived = left != null && left < 80;

  return (
    <div className="follow-screen">
      <MapView
        key={night ? 'night' : 'day'} night={night}
        route={route} jeepneys={[]} me={share?.point ?? null} dest={share?.dest?.point ?? null} visible onReady={setMap}
        padding={{ top: 20, bottom: 220 }}
      />
      <section className="follow-card" aria-live="polite">
        <div className="follow-brand"><Logo size={26} /><span>Sakay Laguna</span></div>
        {share === undefined && !error && <p className="hint">{t('Loading…')}</p>}
        {error && <p className="warn">{error}</p>}
        {share === null && <p className="warn">{t('This link is no longer active. Shared trips stop after a day.')}</p>}
        {share && (
          <>
            <h1 className="follow-title">
              {!share.live ? t('{name}’s trip has ended', { name: share.name }) : arrived ? t('{name} has arrived', { name: share.name }) : t('{name} is on the way', { name: share.name })}
            </h1>
            {share.dest && <p className="sub"><Icon name="pin" size={14} /> {t('Going to {place}', { place: share.dest.label ?? t('their destination') })}</p>}
            {share.live && share.point && (
              <p className="follow-meta">
                {left != null && !arrived && <span>{t('{d} away (straight line)', { d: fmtMeters(left) })}</span>}
                {share.updatedAt && <span>{t('Updated {when}', { when: agoText(share.updatedAt) })}</span>}
              </p>
            )}
            {share.live && !share.point && <p className="hint">{t('Waiting for their phone to send its location…')}</p>}
            {share.live && share.updatedAt && Date.now() - share.updatedAt.getTime() > 5 * 60 * 1000 && (
              <p className="warn small">{t('No update for a while. Their phone may be offline or the app closed.')}</p>
            )}
            {share.point && share.live && (
              <a className="link-chevron" href={`https://maps.google.com/?q=${share.point[1]},${share.point[0]}`} target="_blank" rel="noreferrer">
                {t('Open in Google Maps')} <Icon name="arrow" size={12} />
              </a>
            )}
          </>
        )}
        <p className="fineprint">{t('In an emergency, call 911.')}</p>
      </section>
    </div>
  );
}
