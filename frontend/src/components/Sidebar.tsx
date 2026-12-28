import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Archive,
  Star,
  Trash2,
  NotebookText,
  Plus,
  Menu,
  Search,
  X,
  Folder,
  Leaf,
  Check,
} from 'lucide-react';
import { addCollection, NoteWriteError, type WorkspaceData } from '../api/notes';
import { Brand } from './Brand';

import { replaceFilters, sections, sectionOf } from '../filters';
const icons = { all: NotebookText, favorites: Star, archive: Archive, trash: Trash2 };
interface Props {
  data: WorkspaceData;
  session: string;
  onExpired: () => void;
}
export function Sidebar({ data, session, onExpired }: Props) {
  const [params, setParams] = useSearchParams();
  const section = sectionOf(params);
  const category = params.get('category');
  const [mobile, setMobile] = useState(() => window.innerWidth < 901);
  useEffect(() => {
    const resize = () => setMobile(window.innerWidth < 901);
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, []);
  const drawer = useRef<HTMLDialogElement>(null);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  function open(section: string, category = '') {
    const params = new URLSearchParams();
    if (section !== 'all') params.set('section', section);
    if (category) params.set('category', category);
    setParams(params);
    setCreating(false);
    drawer.current?.close();
  }
  async function create(e: FormEvent) {
    e.preventDefault();
    if (!name.trim() || saving) return;
    setSaving(true);
    setError('');
    try {
      const existing = data.collections.find(
        (c) => c.localeCompare(name.trim(), undefined, { sensitivity: 'base' }) === 0,
      );
      if (!existing) await addCollection(session, name.trim());
      open('all', existing ?? name.trim());
      setName('');
    } catch (reason) {
      if (reason instanceof NoteWriteError && reason.status === 401) onExpired();
      else setError('Couldn’t save this collection. Please try again.');
    } finally {
      setSaving(false);
    }
  }
  const links = (
    <>
      <Brand />
      <div className="space-label">My workspace</div>
      <nav aria-label="Folders">
        {(Object.keys(sections) as (keyof typeof sections)[]).map((key) => {
          const Icon = icons[key];
          return (
            <button
              key={key}
              aria-current={section === key && !category ? 'page' : undefined}
              onClick={() => open(key)}
            >
              <Icon size={18} />
              {sections[key]}
              <small>{data[key]}</small>
            </button>
          );
        })}
      </nav>
      <div className="space-label">
        Collections
        <button
          aria-label="New collection"
          title="New collection"
          onClick={() => {
            setCreating(!creating);
            setError('');
          }}
        >
          {creating ? <X size={17} /> : <Plus size={17} />}
        </button>
      </div>
      {creating && (
        <form onSubmit={create}>
          <input
            maxLength={40}
            required
            placeholder="Collection name"
            aria-label="Collection name"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <button type="submit" aria-label="Save collection" disabled={saving || !name.trim()}>
            <Check size={17} />
          </button>
        </form>
      )}
      {error && <p role="alert">{error}</p>}
      <nav aria-label="Collections">
        {data.collections.map((c) => (
          <button
            key={c}
            aria-current={category === c ? 'page' : undefined}
            onClick={() => open('all', c)}
          >
            <Folder size={17} />
            <span>{c}</span>
          </button>
        ))}
      </nav>
      <div className="aside-tip">
        <Leaf size={21} />
        <b>Make a little space.</b>Big ideas often begin with a small note.
      </div>
    </>
  );
  if (!mobile) return <aside className="rail">{links}</aside>;
  return (
    <>
      <button
        className="open-drawer"
        aria-label="Open sidebar"
        onClick={() => drawer.current?.showModal()}
      >
        <Menu />
      </button>
      <dialog ref={drawer} className="drawer" aria-label="Workspace navigation">
        <button
          className="close-drawer"
          aria-label="Close sidebar"
          onClick={() => drawer.current?.close()}
        >
          <X />
        </button>
        <div className="rail">{links}</div>
      </dialog>
    </>
  );
}

export function SearchBar() {
  const [params, setParams] = useSearchParams();
  const initial = params.get('q') ?? '';
  const [draft, setDraft] = useState({ initial, text: initial });
  if (initial !== draft.initial) setDraft({ initial, text: initial });
  const text = draft.text;
  const setText = (text: string) => setDraft({ initial, text });
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (
        e.key === '/' &&
        !e.ctrlKey &&
        !e.metaKey &&
        !document.querySelector('dialog[open]') &&
        !(e.target instanceof HTMLInputElement)
      ) {
        e.preventDefault();
        input.current?.focus();
      }
    }
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, []);
  useEffect(() => {
    if (text.trim() === initial) return;
    const timer = window.setTimeout(
      () => setParams(replaceFilters(params, { q: text.trim() }), { replace: true }),
      350,
    );
    return () => window.clearTimeout(timer);
  }, [initial, params, setParams, text]);
  return (
    <form
      className="find"
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        setParams(replaceFilters(params, { q: text.trim() }), { replace: true });
      }}
    >
      <Search size={18} />
      <input
        ref={input}
        type="search"
        aria-label="Search notes"
        placeholder="Search notes…"
        maxLength={120}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      {text ? (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => {
            setText('');
            input.current?.focus();
          }}
        >
          <X size={16} />
        </button>
      ) : (
        <kbd>/</kbd>
      )}
    </form>
  );
}
