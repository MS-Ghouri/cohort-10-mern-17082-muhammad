import { Pin, Star, X, Plus } from 'lucide-react';
import { colors, kinds, type Organization } from '../api/notes';
import { labels } from '../filters';
interface Props {
  value: Organization;
  update: (value: Organization) => void;
  collections: string[];
  disabled: boolean;
}
export function NoteOptions({ value, update, collections, disabled }: Props) {
  function set(patch: Partial<Organization>) {
    update({ ...value, ...patch });
  }
  return (
    <fieldset className="options" disabled={disabled}>
      <label>
        Type
        <select
          aria-label="Note type"
          value={value.kind}
          disabled={value.tasks.length > 0}
          onChange={(e) => set({ kind: e.target.value as Organization['kind'] })}
        >
          {kinds.map((k) => (
            <option value={k} key={k}>
              {labels[k]}
            </option>
          ))}
        </select>
      </label>
      <label>
        Collection
        <select
          aria-label="Collection"
          value={value.category}
          onChange={(e) => set({ category: e.target.value })}
        >
          {[...new Set([...collections, value.category])].map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>
      <div className="swatches">
        {colors.map((color) => (
          <button
            key={color}
            type="button"
            aria-label={color}
            title={color}
            aria-pressed={value.color === color}
            className={'tone-' + color}
            onClick={() => set({ color })}
          />
        ))}
      </div>
      <button
        type="button"
        aria-pressed={value.pinned}
        onClick={() => set({ pinned: !value.pinned })}
      >
        <Pin size={16} />
        Pin note
      </button>
      <button
        type="button"
        aria-pressed={value.favorite}
        onClick={() => set({ favorite: !value.favorite })}
      >
        <Star size={16} />
        Favorite
      </button>
    </fieldset>
  );
}
export function TaskEditor({ value, update, disabled }: Omit<Props, 'collections'>) {
  const { tasks } = value;
  const items = tasks.length ? tasks : [{ text: '', done: false }];
  function edit(index: number, patch: Partial<Organization['tasks'][number]>) {
    update({
      ...value,
      tasks: items.map((item, i) => (index === i ? { ...item, ...patch } : item)),
    });
  }
  return (
    <fieldset className="tasks" disabled={disabled}>
      <legend>
        Checklist · {tasks.filter((t) => t.done).length} of {tasks.length} complete
      </legend>
      {items.map((item, i) => (
        <div key={i}>
          <input
            type="checkbox"
            aria-label={'Complete item ' + (i + 1)}
            checked={item.done}
            onChange={(e) => edit(i, { done: e.target.checked })}
          />
          <textarea
            rows={1}
            aria-label={'Item ' + (i + 1)}
            placeholder="Add an item"
            maxLength={300}
            value={item.text}
            onChange={(e) => edit(i, { text: e.target.value })}
            onKeyDown={(e) => {
              if (e.key !== 'Enter') return;
              e.preventDefault();
              if (items.length >= 100 || !item.text.trim()) return;
              const row = e.currentTarget.parentElement;
              update({
                ...value,
                tasks: [...items.slice(0, i + 1), { text: '', done: false }, ...items.slice(i + 1)],
              });
              requestAnimationFrame(() =>
                row?.nextElementSibling?.querySelector('textarea')?.focus(),
              );
            }}
          />
          <button
            type="button"
            aria-label={'Remove item ' + (i + 1)}
            onClick={() => update({ ...value, tasks: items.filter((_, n) => n !== i) })}
          >
            <X size={17} />
          </button>
        </div>
      ))}
      <button
        type="button"
        disabled={items.length >= 100 || !items.at(-1)?.text.trim()}
        onClick={() => update({ ...value, tasks: [...items, { text: '', done: false }] })}
      >
        <Plus size={16} /> Add item
      </button>
      {tasks.length > 0 && <small>Remove all items to switch note type.</small>}
    </fieldset>
  );
}
