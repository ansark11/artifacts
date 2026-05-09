import { useState } from 'preact/hooks'

export default function NameEditor({ name, onSave }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');

  function startEdit(e) {
    e.stopPropagation();
    setDraft(name);
    setEditing(true);
  }

  function commit() {
    const trimmed = draft.trim();
    onSave(trimmed || name);
    setEditing(false);
  }

  function onKeyDown(e) {
    if (e.key === 'Enter') { e.preventDefault(); commit(); }
    if (e.key === 'Escape') { setEditing(false); }
  }

  if (editing) {
    return (
      <input
        class="pa-tab-name-input"
        value={draft}
        onInput={e => setDraft(e.target.value)}
        onKeyDown={onKeyDown}
        onBlur={commit}
        onClick={e => e.stopPropagation()}
        autoFocus
      />
    );
  }

  return (
    <span class="pa-tab-name" onDblClick={startEdit} title="Double-click to rename">
      {name}
    </span>
  );
}
