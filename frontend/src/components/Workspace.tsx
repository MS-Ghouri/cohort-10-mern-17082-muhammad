import { useState } from 'react';
import { Link, useMatch } from 'react-router-dom';
import { ArrowLeft, LogOut, NotebookPen } from 'lucide-react';
import { AccountError, signOut, type Account } from '../api/account';
import { Brand } from './Brand';

interface Props {
  account: Account;
  onLogout: () => void;
}
export function Workspace({ account, onLogout }: Props) {
  const { user, noteCount } = account;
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
    <div className="shell">
      <header>
        <Brand />
        <nav>
          <Link className="profile-link" aria-label="My profile" to="/profile">
            <span>{Array.from(user.name)[0]?.toUpperCase()}</span>Profile
          </Link>
          <button className="logout" onClick={logout} disabled={busy}>
            <LogOut size={17} />
            {busy ? 'Logging out…' : 'Log out'}
          </button>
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
        <main className="dashboard">
          <div className="kicker">Your daily notes keeper</div>
          <h1>
            Welcome, {user.name.split(' ')[0]}
            <span>.</span>
          </h1>
          <div className="empty">
            <NotebookPen aria-hidden size={44} strokeWidth={1.35} />
            <h2>
              {noteCount
                ? noteCount + ' saved ' + (noteCount === 1 ? 'note' : 'notes')
                : 'No notes yet'}
            </h2>
            <p>
              {noteCount
                ? 'Your notes are stored in your account.'
                : 'Your notes will appear here.'}
            </p>
            <Link to="/profile">View my profile</Link>
          </div>
        </main>
      )}
    </div>
  );
}
