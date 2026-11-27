// More → Lost and found, and More → My trips.
import { useEffect, useState } from 'react';
import { PageHeader, navigate } from '../components/ui.jsx';
import Icon from '../components/Icon.jsx';
import { useAuth } from '../lib/auth.jsx';
import { setPrefs } from '../lib/prefs.js';
import { isDemo } from '../lib/supabase.js';
import { peso } from '../lib/fare.js';
import { haptic } from '../lib/haptics.js';
import { reportLostItem, myLostItems, closeLostItem, LOST_STATUS, useMyTrips, monthTotals, removeMyTrip, clearMyTrips } from '../lib/rides.js';
import { t } from '../lib/i18n.js';

const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Manila' });
const daysAgo = (n) => new Date(Date.now() - n * 86400000).toLocaleDateString('en-CA', { timeZone: 'Asia/Manila' });

export function LostAndFound({ route }) {
  const { user } = useAuth();
  const [item, setItem] = useState('');
  const [plate, setPlate] = useState('');
  const [lostOn, setLostOn] = useState(today());
  const [lostTime, setLostTime] = useState('');
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const [mine, setMine] = useState(null);

  const load = () => myLostItems().then(setMine).catch((e) => setMsg({ kind: 'warn', text: e.message }));
  useEffect(() => { if (user && !isDemo) load(); }, [user]); // eslint-disable-line react-hooks/exhaustive-deps

  async function submit(e) {
    e.preventDefault();
    if (item.trim().length < 3) return setMsg({ kind: 'warn', text: t('Say what you lost, e.g. “Black umbrella”.') });
    setBusy(true);
    setMsg(null);
    try {
      await reportLostItem({ routeId: route.id, plate: plate.trim(), lostOn, lostTime: lostTime.trim(), item: item.trim(), details: details.trim() });
      haptic.success();
      setItem(''); setPlate(''); setLostTime(''); setDetails('');
      setMsg({ kind: 'ok', text: t('Reported. Drivers of that jeepney (or of the route, if you don’t know the plate) will see it. Check back here for their answer.') });
      load();
    } catch (err) {
      setMsg({ kind: 'warn', text: err.message });
    } finally {
      setBusy(false);
    }
  }

  async function close(entry, status) {
    try {
      await closeLostItem(entry.id, status);
      load();
    } catch (err) {
      setMsg({ kind: 'warn', text: err.message });
    }
  }

  return (
    <div className="page">
      <PageHeader title={t('Lost and found')} back="more" />
      <div className="page-body">
        <p className="body-text muted">{t('Left something in a jeepney? Tell the drivers. When one finds it, they say here where you can pick it up.')}</p>
        {isDemo ? (
          <p className="hint">{t('This works once the database is connected.')}</p>
        ) : !user ? (
          <div className="card">
            <p className="body-text">{t('Sign in to report a lost item, so the driver’s answer reaches you.')}</p>
            <button className="btn primary" onClick={() => setPrefs({ guest: false })}>{t('Sign in')}</button>
          </div>
        ) : (
          <form className="card form" onSubmit={submit}>
            <label className="field"><span className="label">{t('What did you lose?')}</span>
              <input value={item} onChange={(e) => setItem(e.target.value.slice(0, 120))} maxLength={120} placeholder={t('e.g. Black umbrella, school ID, phone')} />
            </label>
            <label className="field"><span className="label">{t('Plate number (if you know it)')}</span>
              <input value={plate} onChange={(e) => setPlate(e.target.value.slice(0, 20))} maxLength={20} placeholder={t('e.g. MAG 101')} />
            </label>
            <div className="fare-inputs two">
              <label><small>{t('Date')}</small><input type="date" value={lostOn} min={daysAgo(30)} max={today()} onChange={(e) => setLostOn(e.target.value)} /></label>
              <label><small>{t('About what time?')}</small><input value={lostTime} onChange={(e) => setLostTime(e.target.value.slice(0, 40))} maxLength={40} placeholder={t('e.g. 7 AM, going to Sta. Cruz')} /></label>
            </div>
            <label className="field"><span className="label">{t('Details (optional)')}</span>
              <textarea rows={3} value={details} onChange={(e) => setDetails(e.target.value.slice(0, 500))} maxLength={500} placeholder={t('Color, brand, where you sat… Don’t write your phone number.')} />
            </label>
            {msg && <p className={msg.kind === 'ok' ? 'ok' : 'warn'}>{msg.text}</p>}
            <button className="btn primary wide" disabled={busy}>{busy ? t('Sending…') : t('Report lost item')}</button>
          </form>
        )}

        {mine?.length > 0 && (
          <>
            <h3>{t('Your reports')}</h3>
            <ul className="lost-list">
              {mine.map((entry) => (
                <li key={entry.id} className="lost-row">
                  <div className="lost-head">
                    <b>{entry.item}</b>
                    <span className={`pill ${entry.status === 'found' || entry.status === 'returned' ? 'ok-pill' : ''}`}>{t(LOST_STATUS[entry.status] ?? entry.status)}</span>
                  </div>
                  <span className="sub">{entry.lostOn}{entry.plate ? ` · ${entry.plate}` : ''}{entry.lostTime ? ` · ${entry.lostTime}` : ''}</span>
                  {entry.driverNote && <p className="ok small"><Icon name="check" size={14} /> {t('Driver: {note}', { note: entry.driverNote })}</p>}
                  {(entry.status === 'open' || entry.status === 'found') && (
                    <div className="row">
                      {entry.status === 'found' && <button className="btn small primary" onClick={() => close(entry, 'returned')}>{t('I got it back')}</button>}
                      <button className="link-btn small" onClick={() => close(entry, 'closed')}>{t('Stop looking')}</button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}

export function MyTrips() {
  const trips = useMyTrips();
  const month = monthTotals(trips);
  const monthName = new Date().toLocaleDateString('en-PH', { month: 'long', timeZone: 'Asia/Manila' });
  const fmtDate = (at) => new Date(at).toLocaleString('en-PH', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Manila' });

  return (
    <div className="page">
      <PageHeader title={t('My trips')} back="more" />
      <div className="page-body">
        <div className="card">
          <span className="label">{t('This month ({month})', { month: monthName })}</span>
          <div className="detail-stats">
            <span><small>{t('Trips')}</small><b>{month.trips}</b></span>
            <span><small>{t('Fares (about)')}</small><b>{peso(month.fare)}</b></span>
            <span><small>{t('On the road')}</small><b>{t('{n} min', { n: month.minutes })}</b></span>
          </div>
          <p className="fineprint">{t('Trips are added when you use Start and arrive. Saved on this phone only; fares are estimates.')}</p>
        </div>

        {trips.length ? (
          <section className="trip-history-card" aria-labelledby="recent-trips">
            <h3 id="recent-trips">{t('Recent trips')}</h3>
            <ul className="trip-history">
              {trips.slice(0, 60).map((trip) => (
                <li key={trip.at}>
                  <span className="trip-history-main">
                    <b>{trip.from || t('Start')} → {trip.to}</b>
                    <span className="sub">
                      {fmtDate(trip.at)} · {peso(trip.fare || 0)}{trip.minutes ? ` · ${t('{n} min', { n: trip.minutes })}` : ''}{trip.plate ? ` · ${trip.plate}` : ''}
                    </span>
                  </span>
                  <button className="icon-btn small" onClick={() => removeMyTrip(trip.at)} aria-label={t('Remove this trip')}><Icon name="trash" size={15} /></button>
                </li>
              ))}
            </ul>
          </section>
        ) : (
          <div className="empty compact">
            <span className="empty-icon"><Icon name="history" size={28} /></span>
            <p>{t('No trips yet. Plan a trip on the Map and tap Start: when you arrive, it shows up here.')}</p>
            <button className="btn primary" onClick={() => navigate('map')}>{t('Plan a trip')}</button>
          </div>
        )}
        {trips.length > 0 && (
          <button className="link-btn small danger-text align-start" onClick={() => { if (window.confirm(t('Clear all your trips from this phone?'))) clearMyTrips(); }}>{t('Clear trip history')}</button>
        )}
      </div>
    </div>
  );
}
