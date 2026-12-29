import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Pencil, BookOpen, RefreshCw } from 'lucide-react';
import { Dashboard, Actions, NoteTags } from './Dashboard';
import { changeNote, NoteWriteError, type WorkspaceData } from '../api/notes';
import { NoteReadError, readNotes, type Note, type NotePage } from '../api/notes';
import { cleanHtml } from '../richText';
import { NoteEditor } from './NoteEditor';
import { DeleteNote } from './DeleteNote';

interface Props {
  creating: boolean;
  editing: boolean;
  onCount: (total: number) => void;
  collections: string[];
  onWorkspace: (data: WorkspaceData) => void;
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
export function Notes(props: Props) {
  const { id } = useParams();
  const [search] = useSearchParams();
  const raw = search.get('page') ?? '1';
  const page = /^[1-9]\d{0,9}$/.test(raw) && Number(raw) <= 4294967295 ? Number(raw) : 1;
  const rows = search.get('view') === 'list';
  const options = new URLSearchParams(search);
  options.delete('page');
  options.delete('view');
  const filters = options.size ? '&' + options.toString() : '';
  const url = '/dashboard' + (search.size ? '?' + search.toString() : '');
  const afterSave = rows ? '/dashboard?view=list' : '/dashboard';
  if (props.creating)
    return (
      <NoteEditor
        key={props.sessionId}
        sessionId={props.sessionId}
        onExpired={props.onExpired}
        back={url}
        collections={props.collections}
        afterSave={afterSave}
      />
    );
  return (
    <NotesView
      key={JSON.stringify([props.sessionId, page, id, filters, props.editing])}
      url={url}
      afterSave={afterSave}
      filters={filters}
      {...props}
      id={id}
      page={page}
    />
  );
}

function NotesView({
  collections,
  onWorkspace,
  sessionId,
  onExpired,
  onCount,
  editing,
  id,
  page,
  filters,
  url,
  afterSave,
}: Props & {
  id: string | undefined;
  page: number;
  filters: string;
  url: string;
  afterSave: string;
}) {
  const [result, setResult] = useState<NotePage | Note | NoteReadError>();
  const [attempt, retry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    readNotes(page, id, sessionId, signal, filters)
      .then((value) => {
        if (signal.aborted) return;
        if ('meta' in value) {
          onCount(value.workspace?.all ?? value.meta.total);
          if (value.workspace) onWorkspace(value.workspace);
        }
        setResult(value);
      })
      .catch((error: NoteReadError) => {
        if (signal.aborted) return;
        if (error.status === 401) onExpired();
        else setResult(error);
      });
    return () => controller.abort();
  }, [id, page, sessionId, attempt, onExpired, onCount, filters, onWorkspace]);

  const back = (
    <Link className="back-link" to={url}>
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
  const suffix = url.slice('/dashboard'.length);
  if ('content' in result) {
    if (editing && result.state !== 'trash')
      return (
        <NoteEditor
          note={result}
          sessionId={sessionId}
          back={url}
          afterSave={afterSave}
          collections={collections}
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
              afterDelete={afterSave}
            />
            {result.state !== 'trash' && (
              <Link className="primary" to={'/notes/' + result.id + '/edit' + suffix}>
                <Pencil size={16} aria-hidden />
                Edit
              </Link>
            )}
          </div>
        </div>
        <article className={'entry tone-' + result.color}>
          <div className="entry-bar">
            <NoteTags note={result} />
            <Actions
              note={result}
              sessionId={sessionId}
              onExpired={onExpired}
              reload={() => retry((n) => n + 1)}
            />
          </div>
          <h1 dir="auto">{result.title}</h1>
          <div className="note-dates">
            Updated {timestamp(result.updatedAt)} · Created {timestamp(result.createdAt)}
          </div>
          {result.kind === 'checklist' && (
            <Checklist
              onSaved={(saved) => setResult((current) => (current === result ? saved : current))}
              note={result}
              sessionId={sessionId}
              onExpired={onExpired}
            />
          )}
          {result.kind === 'checklist' && !result.content ? null : result.format === 'html' &&
            result.content ? (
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
  return (
    <Dashboard
      result={result}
      sessionId={sessionId}
      onExpired={onExpired}
      reload={() => retry((n) => n + 1)}
    />
  );
}
function Checklist({
  onSaved,
  note,
  sessionId,
  onExpired,
}: {
  onSaved: (note: Note) => void;
  note: Note;
  sessionId: string;
  onExpired: () => void;
}) {
  const items = note.tasks;
  const [pendingIndex, setPendingIndex] = useState<number | null>(null);
  // Keep the last confirmed tasks intact until the server acknowledges the change.
  function toggled(index: number | null) {
    return items.map((item, i) => (i === index ? { ...item, done: !item.done } : item));
  }
  const visible = pendingIndex === null ? items : toggled(pendingIndex);
  // A late failure must not appear on a newer revision of the checklist.
  const [failure, setFailure] = useState<{ revision: number; message: string }>();
  const errorMessage = failure?.revision === note.revision ? failure.message : undefined;
  async function toggle(index: number) {
    if (pendingIndex !== null) return;
    setPendingIndex(index);
    setFailure(undefined);
    const tasks = toggled(index);
    try {
      const saved = await changeNote(sessionId, note.id, {
        kind: 'checklist',
        tasks,
        expectedRevision: note.revision,
      });
      onSaved(saved);
    } catch (error) {
      if (error instanceof NoteWriteError && error.status === 401) onExpired();
      else
        setFailure({
          revision: note.revision,
          message:
            error instanceof NoteWriteError && error.status === 409
              ? 'This checklist changed in another tab. Reload to see the latest items.'
              : 'Couldn’t update this item. Try again.',
        });
    } finally {
      setPendingIndex(null);
    }
  }
  return (
    <div className="tasks">
      <small>
        {visible.filter((t) => t.done).length} of {items.length} complete
      </small>
      {visible.map((task, i) => (
        <label key={i}>
          <input
            type="checkbox"
            checked={task.done}
            disabled={pendingIndex !== null || note.state === 'trash'}
            onChange={() => toggle(i)}
          />
          <span>{task.text}</span>
        </label>
      ))}
      {errorMessage && <p role="alert">{errorMessage}</p>}
    </div>
  );
}
