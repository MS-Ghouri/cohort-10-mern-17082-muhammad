import { useEffect, useState } from 'react';
import { Link, Navigate, Route, Routes } from 'react-router-dom';
import { currentAccount, type Account } from './api/account';
import { AccountForm } from './components/AccountForm';
import { Workspace } from './components/Workspace';
import { Brand } from './components/Brand';
import { getHealth } from './api/health';

export default function App() {
  const [account, setAccount] = useState<Account | null>();
  const [expired, setExpired] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;
    getHealth(signal)
      .then(() => currentAccount(signal))
      .then((result) => {
        if (!signal.aborted) setAccount(result);
      })
      .catch(() => {
        if (!signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [attempt]);
  useEffect(() => {
    if (!account) return;
    const expire = () => {
      setExpired(true);
      setAccount(null);
    };
    const timeout = window.setTimeout(
      expire,
      Math.max(0, Date.parse(account.expiresAt) - Date.now()),
    );
    const controller = new AbortController();
    const verify = () => {
      const signal = controller.signal;
      currentAccount(signal)
        .then((latest) => {
          if (!signal.aborted && latest?.user.id !== account.user.id) expire();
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
  }, [account]);
  if (failed)
    return (
      <main className="center">
        <Brand />
        <h1>Can’t connect to Notesify.</h1>
        <button
          className="primary"
          onClick={() => {
            setFailed(false);
            setAttempt((n) => n + 1);
          }}
        >
          Try again
        </button>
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
          setAccount(user);
        }}
      />
    );
  const workspace = account ? (
    <Workspace
      account={account}
      onLogout={() => {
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
