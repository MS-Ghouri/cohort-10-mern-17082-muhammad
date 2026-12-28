import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  LayoutGrid,
  List,
  Plus,
  Pin,
  PinOff,
  Star,
  Archive,
  ArchiveRestore,
  Trash2,
  Undo2,
  NotebookPen,
  Lightbulb,
  ListChecks,
  CalendarDays,
  Users,
  FileText,
} from 'lucide-react';
import {
  changeNote,
  NoteWriteError,
  kinds,
  initialWorkspace,
  type NotePage,
  type Note,
} from '../api/notes';
import { replaceFilters, sections, sectionOf, labels } from '../filters';

const symbols = {
  text: FileText,
  checklist: ListChecks,
  idea: Lightbulb,
  journal: CalendarDays,
  meeting: Users,
};
type Summary = NotePage['data'][number];
export function NoteTags({ note }: { note: Summary | Note }) {
  const KindIcon = symbols[note.kind];
  return (
    <div className="tags">
      <span>{note.category}</span>
      <small>
        <KindIcon size={14} />
        {labels[note.kind]}
      </small>
    </div>
  );
}
interface BoardProps {
  result: NotePage;
  sessionId: string;
  onExpired: () => void;
  reload: () => void;
}
export function Actions({
  note,
  sessionId,
  onExpired,
  reload,
}: { note: Summary | Note } & Omit<BoardProps, 'result'>) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  async function apply(patch: Parameters<typeof changeNote>[2]) {
    if (pending) return;
    setPending(true);
    setError(false);
    try {
      await changeNote(sessionId, note.id, patch);
      reload();
    } catch (reason) {
      if (reason instanceof NoteWriteError && reason.status === 401) onExpired();
      else setError(true);
    } finally {
      setPending(false);
    }
  }
  const archived = note.state === 'archive';
  return (
    <div className="quick-actions">
      {error && <span role="alert">Couldn’t update. Retry.</span>}
      {note.state === 'trash' ? (
        <button className="restore" disabled={pending} onClick={() => apply({ state: 'active' })}>
          <Undo2 size={16} />
          Restore
        </button>
      ) : (
        <>
          <button
            disabled={pending}
            aria-label={note.pinned ? 'Unpin' : 'Pin'}
            title={note.pinned ? 'Unpin' : 'Pin'}
            aria-pressed={note.pinned}
            onClick={() => apply({ pinned: !note.pinned })}
          >
            {note.pinned ? <PinOff /> : <Pin />}
          </button>
          <button
            disabled={pending}
            aria-label={note.favorite ? 'Remove favorite' : 'Favorite'}
            title={note.favorite ? 'Remove favorite' : 'Favorite'}
            aria-pressed={note.favorite}
            onClick={() => apply({ favorite: !note.favorite })}
          >
            <Star fill={note.favorite ? 'currentColor' : 'none'} />
          </button>
          <button
            disabled={pending}
            aria-label={archived ? 'Unarchive' : 'Archive note'}
            title={archived ? 'Unarchive' : 'Archive'}
            onClick={() => apply({ state: archived ? 'active' : 'archive' })}
          >
            {archived ? <ArchiveRestore /> : <Archive />}
          </button>
          <button
            disabled={pending}
            aria-label="Move to Trash"
            title="Move to Trash"
            onClick={() => apply({ state: 'trash' })}
          >
            <Trash2 />
          </button>
        </>
      )}
    </div>
  );
}

const date = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });
export function Dashboard({ result, ...actions }: BoardProps) {
  const [params, setParams] = useSearchParams();
  const { total, totalPages, page } = result.meta;
  const rows = params.get('view') === 'list';
  const section = sectionOf(params);
  const category = params.get('category') ?? '';
  const kind = params.get('kind') ?? '';
  const searching = !!params.get('q');
  const filtered = searching || !!category || !!kind || section !== 'all';
  const workspace = result.workspace ?? initialWorkspace;
  const suffix = params.size ? '?' + params.toString() : '';
  function change(filters: Record<string, string>) {
    setParams(replaceFilters(params, filters));
  }
  function url(changes: Record<string, string>) {
    const next = replaceFilters(params, changes);
    return '/dashboard' + (next.size ? '?' + next.toString() : '');
  }
  function layout(list: boolean) {
    return url({ page: page > 1 ? String(page) : '', view: list ? 'list' : '' });
  }
  function group(notes: Summary[], pinned: boolean) {
    if (!notes.length) return null;
    return (
      <section className="note-section">
        {pinned ? (
          <h2>
            <Pin size={17} />
            Pinned notes
          </h2>
        ) : (
          result.data.some((n) => n.pinned) && <h2>Other notes</h2>
        )}
        <ul className={rows ? 'tiles compact' : 'tiles'}>
          {notes.map((note) => (
            <li key={note.id} className={'tile tone-' + note.color}>
              <Link className="tile-link" to={'/notes/' + note.id + suffix}>
                <NoteTags note={note} />
                <h3 dir="auto">{note.title}</h3>
                <p dir="auto">{note.preview || 'No preview available'}</p>
                {note.kind === 'checklist' && (
                  <small className="completion">
                    {note.completed} of {note.taskCount} complete
                  </small>
                )}
              </Link>
              <div className="tile-footer">
                <time dateTime={note.updatedAt} title={new Date(note.updatedAt).toLocaleString()}>
                  {date.format(new Date(note.updatedAt))}
                </time>
                <Actions note={note} {...actions} />
              </div>
            </li>
          ))}
        </ul>
      </section>
    );
  }
  return (
    <main className="board">
      <div className="board-title">
        <div>
          <p className="eyeline">Your daily notes keeper</p>
          <h1>
            {searching
              ? 'Search results'
              : category || (section === 'all' ? 'My notes' : sections[section])}
          </h1>
          <p>
            {total} saved {total === 1 ? 'note' : 'notes'}
          </p>
        </div>
        <Link className="primary" to={'/notes/new' + suffix}>
          <Plus size={18} />
          New note
        </Link>
      </div>
      {!filtered && page === 1 && (
        <div className="landscape">
          <h2>
            Good things start with <em>a thought.</em>
          </h2>
          <p>Capture a passing idea, plan something meaningful, or simply clear your head.</p>
        </div>
      )}
      <div className="filters">
        <label>
          <span>Collection</span>
          <select
            aria-label="Filter by collection"
            value={category}
            onChange={(e) => change({ category: e.target.value })}
          >
            <option value="">All collections</option>
            {workspace.collections.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label>
          <span>Note type</span>
          <select
            aria-label="Filter by type"
            value={kind}
            onChange={(e) => change({ kind: e.target.value })}
          >
            <option value="">All types</option>
            {kinds.map((k) => (
              <option key={k} value={k}>
                {labels[k]}
              </option>
            ))}
          </select>
        </label>
        <label className="order">
          <span>Sort</span>
          <select
            aria-label="Sort notes"
            value={params.get('sort') ?? ''}
            onChange={(e) => change({ sort: e.target.value })}
          >
            <option value="">Last updated</option>
            <option value="title">Title A–Z</option>
          </select>
        </label>
        <div className="layout">
          <Link aria-label="Grid view" aria-current={!rows ? 'true' : undefined} to={layout(false)}>
            <LayoutGrid size={17} />
          </Link>
          <Link aria-label="List view" aria-current={rows ? 'true' : undefined} to={layout(true)}>
            <List size={19} />
          </Link>
        </div>
      </div>
      {!total ? (
        <div className="empty">
          <NotebookPen size={34} />
          <h2>{filtered ? 'No matching notes' : 'No notes yet'}</h2>
          <p>
            {section === 'trash'
              ? 'Notes moved to Trash stay here until you restore or permanently delete them.'
              : filtered
                ? 'Choose another filter or return to all your notes.'
                : 'Select New note to start writing.'}
          </p>
          {filtered && <Link to="/dashboard">Clear filters</Link>}
        </div>
      ) : !result.data.length ? (
        <div className="notes-state">
          <p>This page is empty.</p>
          <Link to={url({})}>Go to first page</Link>
        </div>
      ) : (
        <>
          {group(
            result.data.filter((n) => n.pinned),
            true,
          )}
          {group(
            result.data.filter((n) => !n.pinned),
            false,
          )}
          {totalPages > 1 && (
            <nav className="pages" aria-label="Notes pages">
              {page > 1 && (
                <Link to={url({ page: page > 2 ? String(page - 1) : '' })}>
                  <ArrowLeft size={16} />
                  Previous
                </Link>
              )}
              <span>
                Page {page} of {totalPages}
              </span>
              {page < totalPages && (
                <Link to={url({ page: String(page + 1) })}>
                  Next
                  <ArrowRight size={16} />
                </Link>
              )}
            </nav>
          )}
        </>
      )}
    </main>
  );
}
