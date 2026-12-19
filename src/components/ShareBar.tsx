import { useEffect, useRef, useState } from 'react';
import { buildIcs } from '../lib/ics';
import { shareUrl } from '../lib/share';
import type { Plan, Setup } from '../lib/types';

type Props = { setup: Setup; after: Plan; onFair: () => void };

const icon = {
  link: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" />
      <path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
    </svg>
  ),
  cal: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <rect x="3" y="5" width="18" height="16" rx="3" />
      <path d="M3 10h18M8 3v4M16 3v4M12 13v5M9.5 15.5 12 18l2.5-2.5" />
    </svg>
  ),
};

export function ShareBar({ setup, after, onFair }: Props) {
  const [toast, setToast] = useState<string | null>(null);
  const [fallback, setFallback] = useState<string | null>(null);
  const boxRef = useRef<HTMLInputElement>(null);
  const placed = after.occurrences.filter((o) => !o.impossible).length;

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    if (fallback) boxRef.current?.select();
  }, [fallback]);

  const copy = async () => {
    const url = shareUrl(setup, window.location.href) + '&fair=1';
    try {
      await navigator.clipboard.writeText(url);
      setFallback(null);
      setToast('Link copied. Anyone who opens it sees this exact schedule.');
    } catch {
      setFallback(url);
    }
  };

  const download = () => {
    const ics = buildIcs(setup, after);
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'fair-hour-schedule.ics';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    onFair();
    setToast(`Calendar file saved with ${placed} separate meeting${placed === 1 ? '' : 's'}. Open it to add them to your calendar.`);
  };

  return (
    <>
      <div className="actions">
        <button type="button" className="btn" onClick={copy}>
          {icon.link} Copy share link
        </button>
        <button type="button" className="btn" onClick={download} disabled={!placed} title={placed ? undefined : 'No meeting can be placed yet'}>
          {icon.cal} Download calendar
        </button>
      </div>
      {fallback && (
        <div className="notice info" role="status" style={{ width: '100%' }}>
          <p>Your browser blocked automatic copying. Copy this link yourself:</p>
          <div className="copybox">
            <label className="sr-only" htmlFor="share-fallback">Share link</label>
            <input id="share-fallback" ref={boxRef} className="input" readOnly value={fallback} onFocus={(e) => e.target.select()} />
            <button type="button" className="btn small" onClick={() => setFallback(null)}>Done</button>
          </div>
        </div>
      )}
      <div aria-live="polite" className={toast ? 'toast' : 'sr-only'}>{toast}</div>
    </>
  );
}
