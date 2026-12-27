import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { currentAccount, type Account, type SignedIn } from './api/account';
import { AccountForm } from './components/AccountForm';
import { Workspace } from './components/Workspace';
import { Brand } from './components/Brand';
import { getHealth } from './api/health';

export default function App() {
  const navigate = useNavigate();
  const [account, setAccount] = useState<Account | null>();
  const signOutChannel = useRef<BroadcastChannel | null>(null);
  const [expired, setExpired] = useState(false);
  const [pending, setPending] = useState<SignedIn | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (account !== undefined) return;
    const controller = new AbortController();
    const signal = controller.signal;
    const ready = pending ? Promise.resolve() : getHealth(signal);
    ready
      .then(() => currentAccount(signal))
      .then((result) => {
        if (signal.aborted) return;
        if (
          pending &&
          (pending.user.id !== result?.user.id || pending.sessionId !== result.sessionId)
        ) {
          setFailed(true);
          return;
        }
        setPending(null);
        setAccount(result);
      })
      .catch(() => {
        if (!signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [attempt, pending, account]);
  const onCount = useCallback((total: number) => {
    setAccount((current) =>
      current && current.noteCount !== total ? { ...current, noteCount: total } : current,
    );
  }, []);
  const expire = useCallback(() => {
    setExpired(true);
    setAccount(null);
  }, []);
  useEffect(() => {
    if (!account) return;
    // Clear already-rendered notes in sibling tabs, but leave newer sessions alone.
    if (typeof BroadcastChannel !== 'undefined') {
      const channel = new BroadcastChannel('notesify:sign-out');
      signOutChannel.current = channel;
      channel.onmessage = (event: MessageEvent<unknown>) => {
        if (event.data === account.sessionId) expire();
      };
    }
    const timeout = window.setTimeout(
      expire,
      Math.max(0, Date.parse(account.expiresAt) - Date.now()),
    );
    const controller = new AbortController();
    let verification = 0;
    const verify = () => {
      const request = ++verification;
      const signal = controller.signal;
      currentAccount(signal)
        .then((latest) => {
          if (signal.aborted || request !== verification) return;
          if (latest?.user.id !== account.user.id) expire();
          else setAccount((current) => (current === account ? latest : current));
        })
        .catch(() => {
          /* A temporary connection failure does not end a valid session. */
        });
    };
    window.addEventListener('focus', verify);
    return () => {
      signOutChannel.current?.close();
      signOutChannel.current = null;
      clearTimeout(timeout);
      controller.abort();
      window.removeEventListener('focus', verify);
    };
  }, [account, expire]);
  if (failed)
    return (
      <main className="center">
        <Brand />
        <h1>{pending ? 'Couldn’t open your profile.' : 'Can’t connect to Notesify.'}</h1>
        {pending && (
          <p>
            Sign-in completed. Retry loading your profile, or log in again if your browser session
            changed.
          </p>
        )}
        <button
          className="primary"
          onClick={() => {
            setFailed(false);
            setAttempt((n) => n + 1);
          }}
        >
          Try again
        </button>
        {pending && (
          <button
            onClick={() => {
              void navigate('/login', { replace: true });
              setPending(null);
              setFailed(false);
              setAccount(null);
            }}
          >
            Return to login
          </button>
        )}
      </main>
    );
  if (account === undefined)
    return (
      <main className="center">
        <Brand />
        <p role="status">Opening your space…</p>
      </main>
    );
  const home = account ? '/dashboard' : '/login';
  const form = (mode: 'login' | 'signup') =>
    account ? (
      <Navigate replace to="/dashboard" />
    ) : (
      <AccountForm
        key={mode}
        mode={mode}
        expired={expired}
        onSuccess={(user) => {
          setExpired(false);
          setAccount(undefined);
          setPending(user);
        }}
      />
    );
  const workspace = account ? (
    <Workspace
      account={account}
      onCount={onCount}
      onExpired={expire}
      onLogout={() => {
        signOutChannel.current?.postMessage(account.sessionId);
        setExpired(false);
        setAccount(null);
      }}
    />
  ) : (
    <Navigate replace to="/login" />
  );
  return (
    <Routes>
      <Route path="/" element={<Navigate replace to={home} />} />
      <Route path="/login" element={form('login')} />
      <Route path="/signup" element={form('signup')} />
      <Route path="/dashboard" element={workspace} />
      <Route path="/profile" element={workspace} />
      <Route path="/notes/new" element={workspace} />
      <Route path="/notes/:id" element={workspace} />
      <Route path="/notes/:id/edit" element={workspace} />
      <Route
        path="*"
        element={
          <main className="center">
            <Brand />
            <h1>Page not found.</h1>
            <Link to={home}>Back to Notesify</Link>
          </main>
        }
      />
    </Routes>
  );
}
