import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import { deleteNote, NoteWriteError, type Note } from '../api/notes';

interface Props {
  note: Note;
  sessionId: string;
  afterDelete: string;
  onExpired: () => void;
}

export function DeleteNote({ note, sessionId, afterDelete, onExpired }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  async function remove() {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await deleteNote(sessionId, note.id, note.revision);
      if (dialog.current?.open) void navigate(afterDelete, { replace: true });
    } catch (reason) {
      setBusy(false);
      if (reason instanceof NoteWriteError && reason.status === 401) return onExpired();
      setError(
        reason instanceof NoteWriteError
          ? reason.status === 409
            ? 'This note changed in another tab. Reload and check the latest version before deleting.'
            : reason.message
          : 'Couldn’t confirm deletion. Check your connection and try again.',
      );
    }
  }
  return (
    <>
      <button
        className="delete-action"
        onClick={() => {
          setError('');
          dialog.current?.showModal();
        }}
      >
        <Trash2 size={17} aria-hidden />
        Delete
      </button>
      <dialog
        className="confirm-delete"
        ref={dialog}
        aria-labelledby="delete-heading"
        aria-describedby="delete-warning"
        onCancel={(event) => {
          if (busy) event.preventDefault();
        }}
      >
        <h2 id="delete-heading">Delete this note?</h2>
        <p id="delete-warning">
          You’ll permanently delete “<bdi>{note.title}</bdi>”. This can’t be undone.
        </p>
        {error && (
          <p role="alert" className="write-error">
            {error}
          </p>
        )}
        <div className="writing-actions">
          <button disabled={busy} onClick={() => dialog.current?.close()}>
            Cancel
          </button>
          <button className="primary" disabled={busy} onClick={remove}>
            {busy ? 'Deleting…' : 'Delete note'}
          </button>
        </div>
      </dialog>
    </>
  );
}
