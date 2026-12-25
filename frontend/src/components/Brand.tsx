import { Link } from 'react-router-dom';

export function Brand() {
  return (
    <Link to="/" className="brand" aria-label="Notesify home">
      <span aria-hidden="true">n</span>Notesify<i>.</i>
    </Link>
  );
}
