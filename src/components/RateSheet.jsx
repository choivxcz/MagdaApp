// "How was your ride?": thumbs up or down, and a few tags. One rating per
// driver per day (rating again changes it). Serious problems go to
// Report a ride, which reaches the admin.
import { useEffect, useState } from 'react';
import Icon from './Icon.jsx';
import { haptic } from '../lib/haptics.js';
import { rateDriver, GOOD_TAGS, BAD_TAGS } from '../lib/rides.js';
import { navigate } from './ui.jsx';
import { t } from '../lib/i18n.js';

export default function RateSheet({ jeep, onClose, onDone }) {
  const [good, setGood] = useState(null);
  const [tags, setTags] = useState([]);
  const [state, setState] = useState(null); // null | 'sending' | 'sent' | error text

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const choices = good === false ? BAD_TAGS : GOOD_TAGS;
  const toggle = (k) => setTags((list) => (list.includes(k) ? list.filter((x) => x !== k) : list.length >= 5 ? list : [...list, k]));
  const choose = (value) => {
    haptic.tap();
    setGood(value);
    setTags([]);
  };

  async function send() {
    if (good == null) return;
    setState('sending');
    try {
      await rateDriver(jeep.id, good, tags);
      haptic.success();
      setState('sent');
      onDone?.();
    } catch (e) {
      setState(e.message);
    }
  }

  return (
    <div className="modal-backdrop" onClick={(e) => { e.stopPropagation(); onClose(); }}>
      <section className="modal" role="dialog" aria-modal="true" aria-label={t('Rate your ride')} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <b>{t('How was your ride on {plate}?', { plate: jeep.plate ?? t('this jeepney') })}</b>
          <button type="button" className="icon-btn small" onClick={onClose} aria-label={t('Close')}><Icon name="close" size={16} /></button>
        </div>
        {state === 'sent' ? (
          <>
            <p className="ok">{t('Thanks! Your rating helps drivers and other riders.')}</p>
            {good === false && (
              <button type="button" className="link-btn small align-start" onClick={() => { onClose(); navigate('more/report'); }}>
                {t('Something serious happened? Report the ride to the admin')}
              </button>
            )}
            <button type="button" className="btn primary wide" onClick={onClose}>{t('Done')}</button>
          </>
        ) : (
          <>
            <div className="rate-thumbs" role="group" aria-label={t('Rating')}>
              <button type="button" className={`rate-thumb ${good === true ? 'on good' : ''}`} aria-pressed={good === true} onClick={() => choose(true)}>
                <Icon name="thumb" size={26} /> {t('Good ride')}
              </button>
              <button type="button" className={`rate-thumb ${good === false ? 'on bad' : ''}`} aria-pressed={good === false} onClick={() => choose(false)}>
                <Icon name="thumb" size={26} className="flip" /> {t('Not good')}
              </button>
            </div>
            {good != null && (
              <>
                <span className="label">{good ? t('What went well? (optional)') : t('What went wrong? (optional)')}</span>
                <div className="chip-wrap">
                  {Object.entries(choices).map(([k, label]) => (
                    <button type="button" key={k} className={`chip small ${tags.includes(k) ? 'on' : ''}`} aria-pressed={tags.includes(k)} onClick={() => toggle(k)}>
                      {t(label)}
                    </button>
                  ))}
                </div>
              </>
            )}
            {state && state !== 'sending' && <p className="warn small">{state}</p>}
            <button type="button" className="btn primary wide" disabled={good == null || state === 'sending'} onClick={send}>
              {state === 'sending' ? t('Sending…') : t('Send rating')}
            </button>
            <p className="fineprint">{t('The driver sees the tags but not your name.')}</p>
          </>
        )}
      </section>
    </div>
  );
}
