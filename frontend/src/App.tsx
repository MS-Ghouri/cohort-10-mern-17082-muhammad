import { useEffect, useState } from 'react';
import { getHealth } from './api/health';

type Connection = 'loading' | 'ready' | 'error';

export default function App() {
  const [connection, setConnection] = useState<Connection>('loading');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    void getHealth(controller.signal)
      .then(() => {
        if (!controller.signal.aborted) setConnection('ready');
      })
      .catch(() => {
        if (!controller.signal.aborted) setConnection('error');
      });
    return () => controller.abort();
  }, [attempt]);
  function retry() {
    setConnection('loading');
    setAttempt((value) => value + 1);
  }
  return (
    <div className="shell">
      <header className="header">
        <a className="brand" href="/" aria-label="Still home">
          <span className="brand-mark" aria-hidden="true">
            s
          </span>
          still<span className="brand-dot">.</span>
        </a>
        <span className="preview">Development preview</span>
      </header>
      <main className="workspace">
        <div className="intro">
          <p className="eyebrow">LESS NOISE. MORE CLARITY.</p>
          <h1>
            A little room
            <br />
            to think<span>.</span>
          </h1>
          <p className="lede">
            For passing ideas, meaningful plans,
            <br />
            and everything on your mind.
          </p>
        </div>
        <section className="connection-card" aria-labelledby="space-heading">
          <div className="paper-art" aria-hidden="true">
            <span className="paper back" />
            <span className="paper front">
              <i />
              <i />
              <i />
            </span>
            <span className="spark">✧</span>
          </div>
          <p className="eyebrow">YOUR SPACE, TAKING SHAPE</p>
          <h2 id="space-heading">Good things start here.</h2>
          <p className="card-copy">A calmer home for your thoughts is on its way.</p>
          <div className={`connection ${connection}`} role="status" aria-live="polite">
            <span className="status-dot" aria-hidden="true" />
            {connection === 'loading'
              ? 'Checking connection…'
              : connection === 'ready'
                ? 'Connection ready'
                : 'We couldn’t connect. Please try again.'}
          </div>
          <button
            type="button"
            className="primary"
            disabled={connection === 'loading'}
            onClick={retry}
          >
            {connection === 'error'
              ? 'Try again'
              : connection === 'loading'
                ? 'Checking…'
                : 'Check again'}
            <span aria-hidden="true">↗</span>
          </button>
        </section>
      </main>
      <footer>
        <span>THOUGHTFULLY SIMPLE.</span>
        <span>Still · A quiet place to begin.</span>
      </footer>
    </div>
  );
}
