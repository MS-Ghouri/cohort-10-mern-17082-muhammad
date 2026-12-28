import { useEffect, useState } from 'react';
import { Link, useLocation, useMatch, useNavigationType } from 'react-router-dom';
import { Notes } from './Notes';
import { ArrowLeft, CircleCheck, LogOut } from 'lucide-react';
import { AccountError, signOut, type Account } from '../api/account';
import { Brand } from './Brand';

import { initialWorkspace } from '../api/notes';
import { Sidebar, SearchBar } from './Sidebar';
function SaveNotice() {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(false), 3500);
    return () => window.clearTimeout(timer);
  }, []);
  return visible ? (
    <p role="status" className="save-notice">
      <CircleCheck size={18} aria-hidden="true" />
      Note saved
    </p>
  ) : null;
}

interface Props {
  account: Account;
  onCount: (total: number) => void;
  onLogout: (error?: string) => void;
  onExpired: () => void;
}
export function Workspace({ account, onLogout, onExpired, onCount }: Props) {
  const { user, noteCount } = account;
  const location = useLocation();
  // History navigation and reloads must not repeat an earlier save.
  const saved = useNavigationType() === 'REPLACE' && location.state?.noteSaved === true;
  const dashboard = !!useMatch('/dashboard');
  const [data, setData] = useState({
    ...initialWorkspace,
    collections: account.collections ?? initialWorkspace.collections,
  });
  const creating = !!useMatch('/notes/new');
  const editing = !!useMatch('/notes/:id/edit');
  const profile = useMatch('/profile') !== null;
  const [busy, setBusy] = useState(false);
  async function logout() {
    setBusy(true);
    try {
      await signOut(account.sessionId);
      onLogout();
    } catch (reason) {
      // The server may have revoked the cookie before its response was lost.
      const reasonText = reason instanceof AccountError ? reason.message : 'Check your connection.';
      onLogout(
        'Couldn’t log out with confirmation. ' + reasonText + ' Refresh to check the session.',
      );
    }
  }
  return (
    <div className={dashboard ? 'shell studio' : 'shell'}>
      {dashboard && <Sidebar data={data} session={account.sessionId} onExpired={onExpired} />}
      <div className="workspace-body">
        <header>
          {dashboard ? (
            <>
              <span className="studio-logo">
                <Brand />
              </span>
              <SearchBar />
            </>
          ) : (
            <Brand />
          )}
          <nav>
            <Link className="profile-link" aria-label="My profile" to="/profile">
              <span>{Array.from(user.name)[0]?.toUpperCase()}</span>Profile
            </Link>
            {!creating && !editing && (
              <button className="logout" onClick={logout} disabled={busy}>
                <LogOut size={17} />
                {busy ? 'Logging out…' : 'Log out'}
              </button>
            )}
          </nav>
        </header>
        {dashboard && saved && <SaveNotice key={location.key} />}
        {profile ? (
          <main className="profile">
            <Link to="/dashboard">
              <ArrowLeft size={16} />
              Back to notes
            </Link>
            <h1>
              My profile<span>.</span>
            </h1>
            <dl>
              <div>
                <dt>Full name</dt>
                <dd>{user.name}</dd>
              </div>
              <div>
                <dt>Email address</dt>
                <dd>{user.email}</dd>
              </div>
              <div>
                <dt>Member since</dt>
                <dd>
                  {new Date(user.createdAt).toLocaleDateString('en-US', {
                    month: 'long',
                    day: 'numeric',
                    year: 'numeric',
                  })}
                </dd>
              </div>
              <div>
                <dt>Notes</dt>
                <dd>{noteCount}</dd>
              </div>
            </dl>
          </main>
        ) : (
          <Notes
            creating={creating}
            editing={editing}
            onCount={onCount}
            collections={data.collections}
            onWorkspace={setData}
            sessionId={account.sessionId}
            onExpired={onExpired}
          />
        )}
      </div>
    </div>
  );
}
