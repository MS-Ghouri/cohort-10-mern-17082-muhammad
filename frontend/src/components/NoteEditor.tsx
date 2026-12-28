import { lazy, Suspense, useRef, useState, type FormEvent } from 'react';
import { NoteOptions, TaskEditor } from './NoteOptions';
import { kinds, type Organization } from '../api/notes';
import { Link, useSearchParams, useBeforeUnload, useBlocker, useNavigate } from 'react-router-dom';
import { Check, Feather } from 'lucide-react';
import { saveNote, NoteWriteError, type Note } from '../api/notes';

const RichEditor = lazy(() => import('./RichEditor'));

interface Props {
  note?: Note;
  collections: string[];
  sessionId: string;
  back: string;
  afterSave: string;
  onExpired: () => void;
}

export function NoteEditor({ note, collections, sessionId, back, afterSave, onExpired }: Props) {
  const [params] = useSearchParams();
  const initial: Organization = {
    kind: note?.kind ?? kinds.find((k) => k === params.get('kind')) ?? 'text',
    category: note?.category ?? collections.find((c) => c === params.get('category')) ?? 'Personal',
    color: note?.color ?? 'ivory',
    pinned: note?.pinned ?? false,
    favorite: note?.favorite ?? params.get('section') === 'favorites',
    tasks: note?.tasks ?? [],
  };
  const [options, setOptions] = useState(initial);
  const settingsChanged = JSON.stringify(options) !== JSON.stringify(initial);
  const customized =
    settingsChanged ||
    (!note && (initial.kind !== 'text' || initial.category !== 'Personal' || initial.favorite));

  const [title, setTitle] = useState(note?.title ?? '');
  const [editedHtml, setEditedHtml] = useState<string>();
  const content = editedHtml ?? note?.content ?? '';
  const format = editedHtml === undefined && note ? note.format : 'html';
  const bodyText = format === 'html' ? content.replace(/<[^<>]+>/gu, ' ') : content;
  const wordCount = [bodyText, ...options.tasks.map((item) => item.text)].reduce(
    (count, text) => count + (text.match(/\S+/gu)?.length ?? 0),
    0,
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [attempted, setAttempted] = useState(false);
  const titleInput = useRef<HTMLTextAreaElement>(null);
  const saved = useRef(false);
  const navigate = useNavigate();
  const dirty = settingsChanged || title !== (note?.title ?? '') || editedHtml !== undefined;
  const titleLength = Array.from(title.trim()).length;
  const titleError =
    titleLength > 255
      ? 'Keep the title under 256 characters.'
      : attempted && !titleLength
        ? 'Add a title before saving.'
        : '';
  const tooLong = content.length > 1_000_000 && Array.from(content).length > 1_000_000;
  useBlocker(
    () => !saved.current && (saving || (dirty && !window.confirm('Discard your unsaved changes?'))),
  );
  useBeforeUnload((event) => {
    if (!saved.current && (dirty || saving)) {
      event.preventDefault();
      event.returnValue = true;
    }
  });

  async function submit(event: FormEvent) {
    event.preventDefault();
    setAttempted(true);
    if (!titleLength || titleLength > 255) return titleInput.current?.focus();
    if (tooLong || saving) return;
    setSaving(true);
    setError('');
    try {
      const tasks = options.tasks.map((t) => ({ ...t, text: t.text.trim() })).filter((t) => t.text);
      await saveNote(
        sessionId,
        { title: title.trim(), content, format, ...(customized ? { ...options, tasks } : {}) },
        note?.id,
        note?.revision,
      );
      saved.current = true;
      void navigate(afterSave, { replace: true, state: { noteSaved: true } });
    } catch (reason) {
      setSaving(false);
      if (reason instanceof NoteWriteError && reason.status === 401) return onExpired();
      setError(
        reason instanceof NoteWriteError
          ? reason.message
          : 'Couldn’t confirm the save. Your draft is still here.',
      );
    }
  }

  return (
    <main className="writing-space">
      <form onSubmit={submit} aria-label={note ? 'Edit note' : 'New note'}>
        <div className="writing-tools">
          <h1>
            <Feather size={21} aria-hidden />
            {note ? 'Edit note' : 'New note'}
          </h1>
          <div className="writing-actions">
            <Link to={back}>Cancel</Link>
            <button className="primary" disabled={saving} type="submit">
              <Check size={18} aria-hidden />
              {saving ? 'Saving…' : 'Save note'}
            </button>
          </div>
        </div>
        <div className={'paper tone-' + options.color}>
          <NoteOptions
            value={options}
            update={setOptions}
            collections={collections}
            disabled={saving}
          />
          <textarea
            rows={1}
            aria-label="Note title"
            placeholder="Note title"
            ref={titleInput}
            dir="auto"
            value={title}
            readOnly={saving}
            aria-invalid={!!titleError}
            aria-describedby={titleError ? 'title-error' : undefined}
            onChange={(e) => setTitle(e.target.value)}
          />
          {titleError && (
            <p className="write-error" role="alert" id="title-error">
              {titleError}
            </p>
          )}
          {options.kind === 'checklist' && (
            <TaskEditor value={options} update={setOptions} disabled={saving} />
          )}
          <Suspense fallback={<p role="status">Opening editor…</p>}>
            <RichEditor
              kind={options.kind}
              note={note}
              disabled={saving}
              onChange={setEditedHtml}
            />
          </Suspense>
          {tooLong && (
            <p className="write-error" role="alert">
              Keep the note within 1,000,000 characters including formatting.
            </p>
          )}
          <div className="paper-status" role="status">
            <span>
              {wordCount} {wordCount === 1 ? 'word' : 'words'}
            </span>
            {saving
              ? 'Saving…'
              : dirty
                ? 'Unsaved changes'
                : note
                  ? 'Saved note'
                  : 'Ready to write'}
          </div>
        </div>
        {error && (
          <p className="write-error" role="alert">
            {error}
          </p>
        )}
      </form>
    </main>
  );
}
