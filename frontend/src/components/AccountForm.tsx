import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, UserRound, ShieldCheck } from 'lucide-react';
import { AccountError, signIn, type SignedIn } from '../api/account';
import { Brand } from './Brand';

interface Props {
  mode: 'login' | 'signup';
  onSuccess: (account: SignedIn) => void;
  expired: boolean;
  logoutError?: string;
}

export function AccountForm({ mode, onSuccess, expired, logoutError }: Props) {
  const signup = mode === 'signup';
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [fields, setFields] = useState<Record<string, string>>({});
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    const name = String(values.get('name') ?? '').trim();
    const email = String(values.get('email') ?? '').trim();
    const password = String(values.get('password') ?? '');
    const issues: Record<string, string> = {};
    if (signup && (Array.from(name).length < 2 || Array.from(name).length > 100))
      issues.name = 'Enter 2 to 100 characters.';
    const emailField = form.querySelector<HTMLInputElement>('[name=email]');
    if (emailField) emailField.value = email;
    if (!email || !emailField?.validity.valid) issues.email = 'Enter a valid email address.';
    if (!password) issues.password = 'Enter your password.';
    else if (
      signup &&
      (Array.from(password).length < 8 || !/[a-z]/i.test(password) || !/[0-9]/.test(password))
    )
      issues.password = 'Use 8 or more characters with a letter and a number.';
    if (new TextEncoder().encode(password).length > 72)
      issues.password = 'Shorten your password to 72 bytes or fewer.';
    setError('');
    setFields(issues);
    const first = Object.keys(issues)[0];
    if (first) {
      form.querySelector<HTMLInputElement>('[name=' + first + ']')?.focus();
      return;
    }
    setBusy(true);
    try {
      const account = await signIn(mode, { email, password, ...(signup ? { name } : {}) });
      onSuccess(account);
    } catch (reason) {
      if (reason instanceof AccountError) {
        setFields(reason.fields);
        if (!Object.keys(reason.fields).length) setError(reason.message);
      } else setError('Could not reach Notesify. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }
  function field(id: 'name' | 'email' | 'password', label: string, placeholder: string) {
    const secret = id === 'password';
    const Icon = secret ? LockKeyhole : id === 'name' ? UserRound : Mail;
    return (
      <div className="field">
        <label htmlFor={id}>{label}</label>
        <div className={'input-box' + (fields[id] ? ' invalid' : '')}>
          <Icon aria-hidden size={19} strokeWidth={1.65} />
          <input
            id={id}
            name={id}
            required
            disabled={busy}
            placeholder={placeholder}
            type={secret && !visible ? 'password' : id === 'email' ? 'email' : 'text'}
            autoComplete={secret ? (signup ? 'new-password' : 'current-password') : id}
            aria-invalid={!!fields[id]}
            aria-describedby={fields[id] ? id + '-error' : secret && signup ? 'hint' : undefined}
            onChange={() => {
              setError('');
              setFields((previous) => ({ ...previous, [id]: '' }));
            }}
          />
          {secret && (
            <button
              type="button"
              className="reveal"
              aria-label={visible ? 'Hide password' : 'Show password'}
              onClick={() => setVisible(!visible)}
            >
              {visible ? <EyeOff size={19} /> : <Eye size={19} />}
            </button>
          )}
        </div>
        {fields[id] ? (
          <p className="error" role="alert" id={id + '-error'}>
            {fields[id]}
          </p>
        ) : (
          secret &&
          signup && <p id="hint">At least 8 characters, including a letter and a number.</p>
        )}
      </div>
    );
  }
  return (
    <main className="auth">
      <aside className="scene">
        <Brand />
        <div className="story">
          <div className="kicker">your daily notes keeper</div>
          <p>
            Your thoughts. <br />
            Your space.
            <br />
            <em>A clearer mind.</em>
          </p>
        </div>
      </aside>
      <section className="form-side">
        <form onSubmit={submit} noValidate className="account-form">
          <h1>
            {signup ? 'Create your account' : 'Welcome back'}
            <span>.</span>
          </h1>
          <p className="caption">
            {signup
              ? 'Start keeping your notes in one place.'
              : 'Log in to pick up where you left off.'}
          </p>
          {logoutError && !signup && (
            <p role="alert" className="error notice">
              {logoutError}
            </p>
          )}
          {expired && !signup && (
            <p role="status" className="notice">
              Your session ended. Please log in again.
            </p>
          )}
          {signup && field('name', 'Full name', 'Your full name')}
          {field('email', 'Email address', 'you@example.com')}
          {field('password', 'Password', signup ? 'Create a password' : 'Enter your password')}
          {error && (
            <p role="alert" className="error notice">
              {error}
            </p>
          )}
          <button type="submit" className="primary" disabled={busy}>
            {busy
              ? signup
                ? 'Creating account…'
                : 'Logging in…'
              : signup
                ? 'Create account'
                : 'Log in'}
            <ArrowRight size={19} aria-hidden />
          </button>
          <p className="switch">
            {signup ? 'Already have an account?' : 'New to Notesify?'}{' '}
            <Link to={signup ? '/login' : '/signup'}>
              {signup ? 'Log in' : 'Create an account'}
            </Link>
          </p>
        </form>
        <div className="privacy">
          <ShieldCheck size={16} aria-hidden /> Your notes are private to you.
        </div>
      </section>
    </main>
  );
}
