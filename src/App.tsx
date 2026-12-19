import { useEffect, useMemo, useRef, useState } from 'react';
import { Ledger } from './components/Ledger';
import { Schedule } from './components/Schedule';
import { ViewAs } from './components/ViewAs';
import { TeamEditor } from './components/TeamEditor';
import { MeetingEditor } from './components/MeetingEditor';
import { ShareBar } from './components/ShareBar';
import { Intro } from './components/Intro';
import { Why } from './components/Why';
import { CalendarPanel } from './components/CalendarPanel';
import { decodeSetup, encodeSetup, readHash, SHARE_KEY } from './lib/share';
import { sampleSetup } from './lib/sample';
import { solveFixed, solveRotation } from './lib/solver';
import type { Setup } from './lib/types';

type Boot = { setup: Setup; fair: boolean; error: string | null; fromLink: boolean };

function boot(): Boot {
  const code = readHash(window.location.hash);
  if (code == null) return { setup: sampleSetup(), fair: false, error: null, fromLink: false };
  const r = decodeSetup(code);
  if (!r.ok) return { setup: sampleSetup(), fair: false, error: r.error, fromLink: false };
  return { setup: r.setup, fair: /[#&]fair=1/.test(window.location.hash), error: null, fromLink: true };
}

export default function App() {
  const first = useRef<Boot>();
  if (!first.current) first.current = boot();
  const [setup, setSetup] = useState<Setup>(first.current.setup);
  const [fair, setFair] = useState(first.current.fair);
  const [viewAs, setViewAs] = useState<string | null>(null);
  const [linkError, setLinkError] = useState<string | null>(first.current.error);
  const teamRef = useRef<HTMLDivElement>(null);
  const [toast, setToast] = useState<string | null>(null);
  const goToCalendar = () => {
    setFair(true);
    // Wait for the fair view to render, since it changes the page height above the panel.
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const el = document.getElementById('add-to-calendar');
        el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        el?.focus({ preventScroll: true });
      }),
    );
  };

  const isSample = useMemo(() => encodeSetup(setup) === encodeSetup(sampleSetup(setup.meeting.startDate)), [setup]);
  const before = useMemo(() => solveFixed(setup), [setup]);
  const after = useMemo(() => solveRotation(setup), [setup]);

  // Keep the address bar in step with the setup, so a refresh or a copied URL rebuilds the same schedule.
  useEffect(() => {
    const hash = `#${SHARE_KEY}=${encodeSetup(setup)}${fair ? '&fair=1' : ''}`;
    if (window.location.hash !== hash) window.history.replaceState(null, '', hash);
  }, [setup, fair]);

  useEffect(() => {
    if (viewAs && !setup.people.some((p) => p.id === viewAs)) setViewAs(null);
  }, [setup, viewAs]);

  const goToTeam = () => {
    teamRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    teamRef.current?.focus({ preventScroll: true });
  };

  return (
    <>
      <a className="skip" href="#main">Skip to the content</a>
      <header className="top">
        <div className="wrap">
          <div className="brand">
            <svg width="40" height="40" viewBox="0 0 32 32" aria-hidden="true">
              <rect width="32" height="32" rx="8" fill="#e0684b" />
              <rect x="7" y="18" width="4" height="7" rx="1.5" fill="#fff" />
              <rect x="14" y="14" width="4" height="11" rx="1.5" fill="#fff" />
              <rect x="21" y="10" width="4" height="15" rx="1.5" fill="#fff" />
              <path d="M6 9h20" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeDasharray="2 3" />
            </svg>
            <div>
              <h1>Fair Hour</h1>
              <p>Fair meeting times for teams across time zones</p>
            </div>
          </div>
          <ShareBar setup={setup} after={after} onAddToCalendar={goToCalendar} toast={toast} setToast={setToast} />
        </div>
      </header>

      <main id="main" className="wrap" tabIndex={-1}>
        {linkError && (
          <div className="notice warn" role="alert">
            <p>{linkError}</p>
            <button type="button" className="btn small" onClick={() => setLinkError(null)}>OK, use the sample</button>
          </div>
        )}
        <Intro
          setup={setup}
          before={before}
          after={after}
          isSample={isSample}
          onTryOwn={goToTeam}
          onSeeExample={() => document.getElementById('example')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
        />
        <Ledger
          setup={setup}
          before={before}
          after={after}
          fair={fair}
          viewAs={viewAs}
          onMakeFair={() => setFair(true)}
          onMode={setFair}
        />
        <ViewAs people={setup.people} value={viewAs} onChange={setViewAs} />
        <Schedule setup={setup} plan={fair ? after : before} fair={fair} viewAs={viewAs} onEditTeam={goToTeam}
          message={after.impossible || fair ? after.message : before.message}
        />
        <CalendarPanel setup={setup} after={after} onAdded={(m) => { setFair(true); setToast(m); }} />
        <Why onTryOwn={goToTeam} />
        <div className="section-head" ref={teamRef} tabIndex={-1} id="setup">
          <h2>Set up your own team</h2>
          <p>Replace the example people with yours. The ledger and schedule above update as you go.</p>
        </div>
        <div className="grid2">
          <TeamEditor
            setup={setup}
            onChange={setSetup}
            onReset={() => {
              if (window.confirm('Replace your team and meeting with the sample team?')) {
                setSetup(sampleSetup());
                setFair(false);
              }
            }}
          />
          <MeetingEditor setup={setup} onChange={setSetup} />
        </div>
      </main>
    </>
  );
}

