import { useState } from 'react';
import { Link, useMatch } from 'react-router-dom';
import { Notes } from './Notes';
import { ArrowLeft, LogOut } from 'lucide-react';
import { AccountError, signOut, type Account } from '../api/account';
import { Brand } from './Brand';

import { initialWorkspace } from '../api/notes';
import { Sidebar, SearchBar } from './Sidebar';
interface Props {
  account: Account;
  onCount: (total: number) => void;
  onLogout: () => void;
  onExpired: () => void;
}
export function Workspace({ account, onLogout, onExpired, onCount }: Props) {
  const { user, noteCount } = account;
  const dashboard = !!useMatch('/dashboard');
  const [data, setData] = useState({
    ...initialWorkspace,
    collections: account.collections ?? initialWorkspace.collections,
  });
  const creating = !!useMatch('/notes/new');
  const editing = !!useMatch('/notes/:id/edit');
  const profile = useMatch('/profile') !== null;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function logout() {
    setBusy(true);
    setError('');
    try {
      await signOut(account.sessionId);
      onLogout();
    } catch (reason) {
      setBusy(false);
      setError(
        reason instanceof AccountError ? reason.message : 'Check your connection and try again.',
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
        {error && (
          <p role="alert" className="notice error">
            Couldn’t log out. {error}
          </p>
        )}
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
