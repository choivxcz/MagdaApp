// "Share my trip live": the link family opens to follow the rider until
// they arrive. The phone sends its spot every 30 seconds (60 with Data
// saver) only while trip mode is on.
import { useEffect, useState } from 'react';
import Icon from './Icon.jsx';
import { followLink } from '../lib/rides.js';
import { canShare, copyText, shareToApps } from '../lib/share.js';
import { t } from '../lib/i18n.js';

export default function LiveShareSheet({ token, to, onStop, onClose }) {
  const [done, setDone] = useState('');
  const link = followLink(token);
  const message = t('Follow my jeepney trip to {place} live on Sakay Laguna:', { place: to?.label ?? t('my destination') });

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <section className="modal" role="dialog" aria-modal="true" aria-label={t('Share my trip live')} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <b>{t('Share my trip live')}</b>
          <button type="button" className="icon-btn small" onClick={onClose} aria-label={t('Close')}><Icon name="close" size={16} /></button>
        </div>
        <p className="body-text">{t('Anyone with this link sees where you are until you arrive or stop sharing (at most 3 hours). They see your first name only.')}</p>
        <p className="share-preview share-link">{link}</p>
        <div className="menu-card">
          {canShare() && (
            <button className="menu-row" onClick={async () => { if ((await shareToApps({ title: t('Share my trip live'), text: message, url: link })) === false) setDone((await copyText(`${message} ${link}`)) ? t('Copied. Paste it in Messenger, SMS or anywhere.') : t('Couldn’t copy on this phone.')); }}>
              <span className="menu-icon"><Icon name="share" size={20} /></span>
              <span className="menu-text"><span className="menu-title">{t('Share to other apps')}</span><span className="menu-sub">{t('Messenger, SMS, Viber…')}</span></span>
            </button>
          )}
          <button className="menu-row" onClick={async () => setDone((await copyText(`${message} ${link}`)) ? t('Copied. Paste it in Messenger, SMS or anywhere.') : t('Couldn’t copy on this phone.'))}>
            <span className="menu-icon"><Icon name="link" size={20} /></span>
            <span className="menu-text"><span className="menu-title">{t('Copy link')}</span><span className="menu-sub">{t('With a short message')}</span></span>
          </button>
        </div>
        {done && <p className="ok small">{done}</p>}
        <button type="button" className="btn wide" onClick={onStop}><Icon name="stop" size={15} fill="currentColor" /> {t('Stop sharing')}</button>
        <p className="fineprint">{t('Keep the app open: phones stop sending your spot when the app is closed.')}</p>
      </section>
    </div>
  );
}
