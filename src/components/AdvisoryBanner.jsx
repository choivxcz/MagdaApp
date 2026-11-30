// The admin's service advisories (flood, road closed, fare change…) as a
// banner. Shows the most urgent one; "+N more" opens the rest.
import { useState } from 'react';
import Icon from './Icon.jsx';
import { useAdvisories, hideAdvisory, advisoryText, ADVISORY_KINDS } from '../lib/advisories.js';
import { useLanguage, currentLanguage, t } from '../lib/i18n.js';

const fmtUntil = (sec) => new Date(sec * 1000).toLocaleString(currentLanguage() === 'tl' ? 'fil-PH' : 'en-PH', {
  weekday: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Manila',
});

function Advisory({ a, more, open, onMore }) {
  const kind = ADVISORY_KINDS[a.kind] ?? ADVISORY_KINDS.other;
  return (
    <div className={`advisory ${a.level}`} role={a.level === 'urgent' ? 'alert' : 'status'}>
      <span className="advisory-icon"><Icon name={kind.icon} size={18} /></span>
      <div className="advisory-text">
        <b>{kind.label}</b>
        <span>{advisoryText(a)}</span>
        <small>{t('Until {time}', { time: fmtUntil(a.until) })}</small>
        {more > 0 && (
          <button className="link-btn small" onClick={onMore} aria-expanded={open}>
            {open ? t('Show less') : t('+{n} more', { n: more })}
          </button>
        )}
      </div>
      <button className="advisory-close" onClick={() => hideAdvisory(a.id)} aria-label={t('Hide this notice')}>
        <Icon name="close" size={14} />
      </button>
    </div>
  );
}

export default function AdvisoryBanner({ className = '' }) {
  useLanguage();
  const list = useAdvisories();
  const [open, setOpen] = useState(false);
  if (!list.length) return null;
  const [first, ...rest] = list;
  return (
    <div className={`advisories ${className}`}>
      <Advisory a={first} more={rest.length} open={open} onMore={() => setOpen((o) => !o)} />
      {open && rest.map((a) => <Advisory key={a.id} a={a} more={0} />)}
    </div>
  );
}
