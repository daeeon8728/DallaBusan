import { useEffect, useState } from 'react';
import type { Locale } from '@trip-fit/domain';
import { getInstagramWelcomeCopy } from '../i18n/instagram-welcome.js';
import './instagram-welcome-sheet.css';

const SESSION_KEY = 'dallabusan:instagram-welcome:v1';

function isMobileViewport() {
  return typeof window.matchMedia === 'function'
    ? window.matchMedia('(max-width: 767px)').matches
    : window.innerWidth <= 767;
}

function wasDismissed() {
  try {
    return window.sessionStorage.getItem(SESSION_KEY) === 'dismissed';
  } catch {
    return false;
  }
}

export function InstagramWelcomeSheet({ locale, onNavigate }: { locale: Locale; onNavigate: (path: string) => void }) {
  const [open, setOpen] = useState(false);
  const copy = getInstagramWelcomeCopy(locale);
  // Route each Reel campaign to its matching builder preset; unknown or
  // missing campaigns keep the original Gamcheon destination.
  const campaign = new URLSearchParams(window.location.search).get('utm_campaign')?.trim().toLowerCase();
  const preset = campaign && ['oneday', 'skycapsule', 'yacht', 'gamcheon', 'choryang'].includes(campaign) ? campaign : 'gamcheon';

  useEffect(() => {
    const source = new URLSearchParams(window.location.search).get('utm_source')?.trim().toLowerCase();
    if (source !== 'instagram' || !isMobileViewport() || wasDismissed()) return;
    const timer = window.setTimeout(() => setOpen(true), 1200);
    return () => window.clearTimeout(timer);
  }, []);

  function dismiss() {
    try {
      window.sessionStorage.setItem(SESSION_KEY, 'dismissed');
    } catch {
      // Closing remains effective for this render even if browser storage is blocked.
    }
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') dismiss();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  if (!open) return null;

  return <div className="instagram-welcome-layer" data-testid="instagram-welcome-layer">
    <button className="instagram-welcome-backdrop" type="button" aria-label={copy.close} onClick={dismiss} />
    <aside className="instagram-welcome-sheet" role="dialog" aria-modal="false" aria-labelledby="instagram-welcome-title" data-testid="instagram-welcome-sheet">
      <button className="instagram-welcome-close" type="button" aria-label={copy.close} onClick={dismiss}>×</button>
      <p className="instagram-welcome-eyebrow">DALLABUSAN · BUSAN IN YOUR WAY</p>
      <h2 id="instagram-welcome-title">{copy.title}</h2>
      <p className="instagram-welcome-body">{copy.body}</p>
      <button className="instagram-welcome-cta" type="button" onClick={() => {
        dismiss();
        onNavigate('/build-your-day?preset=' + preset);
      }}>{copy.cta}</button>
    </aside>
  </div>;
}
