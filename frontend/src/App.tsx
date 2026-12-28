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
  const activeSession = useRef<string | undefined>(undefined);
  const signedOut = useRef(new Set<string>());
  const [logoutError, setLogoutError] = useState('');
  const [expired, setExpired] = useState(false);
  const [pending, setPending] = useState<SignedIn | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const endSession = useCallback((id: string, expired: boolean, error = '') => {
    if (activeSession.current !== id) return;
    activeSession.current = undefined;
    setLogoutError(error);
    setExpired(expired);
    setAccount(null);
  }, []);
  const sessionId = account?.sessionId;
  const expire = useCallback(() => {
    if (sessionId) endSession(sessionId, true);
  }, [sessionId, endSession]);
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const channel = new BroadcastChannel('notesify:sign-out');
    signOutChannel.current = channel;
    channel.onmessage = (event: MessageEvent<unknown>) => {
      if (typeof event.data !== 'string') return;
      // A profile request can finish after a sibling has revoked that session.
      if (!activeSession.current) signedOut.current.add(event.data);
      endSession(event.data, true);
    };
    return () => {
      channel.close();
      signOutChannel.current = null;
    };
  }, [endSession]);
  useEffect(() => {
    if (account !== undefined) return;
    const controller = new AbortController();
    const signal = controller.signal;
    const ready = pending ? Promise.resolve() : getHealth(signal);
    ready
      .then(() => currentAccount(signal))
      .then((result) => {
        if (signal.aborted) return;
        if (result && signedOut.current.has(result.sessionId)) {
          setPending(null);
          setExpired(true);
          setAccount(null);
          return;
        }
        if (
          pending &&
          (pending.user.id !== result?.user.id || pending.sessionId !== result.sessionId)
        ) {
          setFailed(true);
          return;
        }
        setPending(null);
        signedOut.current.clear();
        activeSession.current = result?.sessionId;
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
  useEffect(() => {
    if (!account) return;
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
          if (latest?.user.id !== account.user.id || latest.sessionId !== account.sessionId)
            expire();
          else setAccount((current) => (current === account ? latest : current));
        })
        .catch(() => {
          /* A temporary connection failure does not end a valid session. */
        });
    };
    window.addEventListener('focus', verify);
    return () => {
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
        logoutError={logoutError}
        onSuccess={(user) => {
          setExpired(false);
          setLogoutError('');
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
      onLogout={(error) => {
        const id = account.sessionId;
        endSession(id, false, error);
        if (!error) {
          signOutChannel.current?.postMessage(id);
          return;
        }
        // A lost reply can mean either a failed request or a revoked session.
        // Keep other tabs' drafts until the server confirms this session ended.
        currentAccount(AbortSignal.timeout(5000))
          .then((latest) => {
            if (latest?.sessionId !== id) signOutChannel.current?.postMessage(id);
          })
          .catch(() => {
            // Other tabs will recheck their own session on focus.
          });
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
