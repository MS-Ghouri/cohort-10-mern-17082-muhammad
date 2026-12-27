import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Plus,
  Pencil,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Clock3,
  LayoutGrid,
  List,
  NotebookPen,
  RefreshCw,
} from 'lucide-react';
import { NoteReadError, readNotes, type Note, type NotePage } from '../api/notes';
import { cleanHtml } from '../richText';
import { NoteEditor } from './NoteEditor';
import { DeleteNote } from './DeleteNote';

interface Props {
  creating: boolean;
  editing: boolean;
  onCount: (total: number) => void;
  name: string;
  sessionId: string;
  onExpired: () => void;
}
const dateFormat = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
});
function timestamp(iso: string) {
  const date = new Date(iso);
  return (
    <time dateTime={iso} title={date.toLocaleString()}>
      {dateFormat.format(date)}
    </time>
  );
}
function dashboard(page: number, rows: boolean) {
  const search = new URLSearchParams();
  if (page > 1) search.set('page', String(page));
  if (rows) search.set('view', 'list');
  return '/dashboard' + (search.size ? '?' + search.toString() : '');
}

export function Notes(props: Props) {
  const { id } = useParams();
  const [search] = useSearchParams();
  const raw = search.get('page') ?? '1';
  const page = /^[1-9]\d{0,9}$/.test(raw) && Number(raw) <= 4294967295 ? Number(raw) : 1;
  const rows = search.get('view') === 'list';
  if (props.creating)
    return (
      <NoteEditor
        key={props.sessionId}
        sessionId={props.sessionId}
        onExpired={props.onExpired}
        back={dashboard(page, rows)}
        afterSave={dashboard(1, rows)}
      />
    );
  return (
    <NotesView
      key={[props.sessionId, page, id].join(':')}
      {...props}
      id={id}
      page={page}
      rows={rows}
    />
  );
}

function NotesView({
  name,
  sessionId,
  onExpired,
  onCount,
  editing,
  id,
  page,
  rows,
}: Props & { id: string | undefined; page: number; rows: boolean }) {
  const [result, setResult] = useState<NotePage | Note | NoteReadError>();
  const [attempt, retry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    readNotes(page, id, sessionId, signal)
      .then((value) => {
        if (signal.aborted) return;
        if ('meta' in value) onCount(value.meta.total);
        setResult(value);
      })
      .catch((error: NoteReadError) => {
        if (signal.aborted) return;
        if (error.status === 401) onExpired();
        else setResult(error);
      });
    return () => controller.abort();
  }, [id, page, sessionId, attempt, onExpired, onCount]);

  const back = (
    <Link className="back-link" to={dashboard(page, rows)}>
      <ArrowLeft size={18} />
      Back to notes
    </Link>
  );
  if (!result)
    return (
      <main className="notes-state" role="status">
        Opening {id ? 'your note' : 'your notes'}…
      </main>
    );
  if (result instanceof NoteReadError) {
    const missing = id && (result.status === 404 || result.status === 400);
    return (
      <main className="notes-state">
        <BookOpen size={34} aria-hidden />
        <h1 role="alert">
          {missing ? 'Note not found' : id ? 'Couldn’t open this note' : 'Couldn’t load your notes'}
        </h1>
        {!missing && (
          <button
            className="primary"
            onClick={() => {
              setResult(undefined);
              retry((n) => n + 1);
            }}
          >
            <RefreshCw size={17} />
            Try again
          </button>
        )}
        {id && back}
      </main>
    );
  }
  const url = dashboard(page, rows);
  const suffix = url.slice('/dashboard'.length);
  if ('content' in result) {
    if (editing)
      return (
        <NoteEditor
          note={result}
          sessionId={sessionId}
          back={url}
          afterSave={dashboard(1, rows)}
          onExpired={onExpired}
        />
      );
    return (
      <main className="reader">
        <div className="writing-tools">
          {back}
          <div className="writing-actions">
            <DeleteNote
              note={result}
              sessionId={sessionId}
              onExpired={onExpired}
              afterDelete={dashboard(1, rows)}
            />
            <Link className="primary" to={'/notes/' + result.id + '/edit' + suffix}>
              <Pencil size={16} aria-hidden />
              Edit
            </Link>
          </div>
        </div>
        <article>
          <h1 dir="auto">{result.title}</h1>
          <div className="note-dates">
            Updated {timestamp(result.updatedAt)} · Created {timestamp(result.createdAt)}
          </div>
          {result.format === 'html' && result.content ? (
            <div
              className="rich-content reading"
              dir="auto"
              dangerouslySetInnerHTML={{ __html: cleanHtml(result.content) }}
            />
          ) : (
            <p className="reading plain-content" dir="auto">
              {result.content || 'This note is empty.'}
            </p>
          )}
        </article>
      </main>
    );
  }
  const { total, totalPages } = result.meta;

  return (
    <main className="dashboard">
      <section className="notes-hero">
        <p className="kicker">Your daily notes keeper</p>
        <h1>
          Welcome, {name.split(' ')[0]}
          <span>.</span>
        </h1>
      </section>
      <div className="notes-heading">
        <h2>My notes</h2>
        <span className="notes-count">
          {total} saved {total === 1 ? 'note' : 'notes'}
        </span>
        {total > 0 && (
          <div className="view-choice">
            <span>
              <Clock3 size={15} />
              Last edited
            </span>
            <Link
              to={dashboard(page, false)}
              aria-label="Grid view"
              aria-current={!rows ? 'true' : undefined}
            >
              <LayoutGrid size={18} />
            </Link>
            <Link
              to={dashboard(page, true)}
              aria-label="List view"
              aria-current={rows ? 'true' : undefined}
            >
              <List size={20} />
            </Link>
          </div>
        )}
        <Link to={'/notes/new' + suffix} className="primary new-note">
          <Plus size={18} aria-hidden />
          New note
        </Link>
      </div>
      {total === 0 ? (
        <div className="empty">
          <NotebookPen aria-hidden size={42} strokeWidth={1.4} />
          <h2>No notes yet</h2>
          <p>Your notes will appear here.</p>
        </div>
      ) : !result.data.length ? (
        <div className="notes-state">
          <p>This page is empty.</p>
          <Link to={dashboard(1, rows)}>Go to first page</Link>
        </div>
      ) : (
        <>
          <ul className={rows ? 'note-grid note-rows' : 'note-grid'}>
            {result.data.map((note) => (
              <li key={note.id}>
                <Link className="note-card" to={'/notes/' + note.id + suffix}>
                  <h3 dir="auto">{note.title}</h3>
                  <p dir="auto">{note.preview || 'No preview available'}</p>
                  <div>
                    {timestamp(note.updatedAt)}
                    <ArrowUpRight size={18} aria-hidden />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
          {totalPages > 1 && (
            <nav className="pages" aria-label="Notes pages">
              {page > 1 && (
                <Link to={dashboard(page - 1, rows)}>
                  <ArrowLeft size={16} />
                  Previous
                </Link>
              )}
              <span>
                Page {page} of {totalPages}
              </span>
              {page < totalPages && (
                <Link to={dashboard(page + 1, rows)}>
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
