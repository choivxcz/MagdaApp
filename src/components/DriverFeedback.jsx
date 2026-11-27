// For drivers, on the Drive tab: their ratings from riders (last 30 days)
// and lost items reported for their jeepney (or their route, when the rider
// didn't know the plate). Loaded once when the tab opens, so it costs
// almost no load; the refresh button checks again.
import { useCallback, useEffect, useState } from 'react';
import Icon from './Icon.jsx';
import { myDriverRating, driverLostItems, driverMarkFound, TAG_LABELS, GOOD_TAGS } from '../lib/rides.js';
import { tipAge } from '../lib/community.js';
import { haptic } from '../lib/haptics.js';
import { t } from '../lib/i18n.js';

function LostItem({ item, onFound }) {
  const [note, setNote] = useState(item.driverNote ?? '');
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    setMsg('');
    try {
      await driverMarkFound(item.id, note.trim());
      haptic.success();
      setOpen(false);
      onFound();
    } catch (err) {
      setMsg(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="lost-row">
      <div className="lost-head">
        <b>{item.item}</b>
        <span className={`pill ${item.status === 'found' ? 'ok-pill' : ''}`}>{item.status === 'found' ? t('Found') : t('Looking for it')}</span>
      </div>
      <span className="sub">
        {item.lostOn}{item.lostTime ? ` · ${item.lostTime}` : ''} · {item.forMyPlate ? t('Your jeepney') : t('Plate unknown')}
      </span>
      {item.details && <p className="body-text">{item.details}</p>}
      {item.driverNote && !open && <p className="sub">{t('Your note: {note}', { note: item.driverNote })}</p>}
      {open ? (
        <form className="lost-form" onSubmit={save}>
          <input value={note} onChange={(e) => setNote(e.target.value.slice(0, 300))} maxLength={300} placeholder={t('Where can they get it? e.g. With the dispatcher at DLTB')} aria-label={t('Where can they get it?')} />
          <button className="btn small primary" disabled={busy || note.trim().length < 3}>{busy ? t('Saving…') : t('Save')}</button>
        </form>
      ) : (
        <button className="btn small align-start" onClick={() => setOpen(true)}>
          <Icon name="check" size={14} /> {item.status === 'found' ? t('Edit pick-up note') : t('I found it')}
        </button>
      )}
      {msg && <p className="warn small">{msg}</p>}
    </li>
  );
}

export default function DriverFeedback() {
  const [rating, setRating] = useState(null);
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const [r, l] = await Promise.all([myDriverRating(), driverLostItems()]);
      setRating(r);
      setItems(l);
      setError('');
    } catch (e) {
      setError(e.message);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const tags = Object.entries(rating?.tags ?? {}).sort((a, b) => b[1] - a[1]);
  const pct = rating?.total ? Math.round((rating.good / rating.total) * 100) : null;

  return (
    <div className="driver-feedback">
      <div className="row spread">
        <span className="label icon-label"><Icon name="thumb" size={16} /> {t('Your rating (last 30 days)')}</span>
        <button className="icon-btn small" onClick={load} aria-label={t('Refresh')}><Icon name="refresh" size={16} /></button>
      </div>
      {error && <p className="warn small">{error}</p>}
      {rating && (rating.total ? (
        <>
          <p className="rating-big"><b>{pct}%</b> {t('good rides')} <span className="sub">· {t('{n} ratings', { n: rating.total })}</span></p>
          {tags.length > 0 && (
            <div className="chip-wrap">
              {tags.map(([k, n]) => <span key={k} className={`chip small ${GOOD_TAGS[k] ? 'good-tag' : 'bad-tag'}`}>{t(TAG_LABELS[k] ?? k)} · {n}</span>)}
            </div>
          )}
        </>
      ) : <p className="sub">{t('No ratings yet. Riders can rate you after a trip.')}</p>)}

      {items && items.length > 0 && (
        <>
          <span className="label icon-label lost-title"><Icon name="warning" size={16} /> {t('Lost items reported')}</span>
          <ul className="lost-list">
            {items.map((item) => <LostItem key={item.id} item={item} onFound={load} />)}
          </ul>
        </>
      )}
    </div>
  );
}
