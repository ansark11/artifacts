import { useState } from 'preact/hooks'
import { artifacts, activeArtifactId, dialogState } from '../state.js'
import { saveArtifacts } from '../../storage.js'
import { getConversationId } from '../../site-adapter/chatgpt.js'

const MAX_ARTIFACTS = 5;

export default function UpdateDialog() {
  const { pendingArtifact } = dialogState.value;
  const existing = artifacts.value;
  const [selectedId, setSelectedId] = useState(existing[0]?.id ?? null);
  const atCap = existing.length >= MAX_ARTIFACTS;

  const preview = pendingArtifact.contentText.length > 120
    ? pendingArtifact.contentText.slice(0, 120) + '…'
    : pendingArtifact.contentText;

  function close() {
    dialogState.value = { open: false, pendingArtifact: null };
  }

  function pinAsNew() {
    const updated = [...existing, pendingArtifact];
    artifacts.value = updated;
    activeArtifactId.value = pendingArtifact.id;
    saveArtifacts(getConversationId(), updated);
    close();
  }

  function replaceExisting() {
    if (!selectedId) return;
    const updated = existing.map(a => a.id === selectedId ? {
      ...a,
      contentHtml: pendingArtifact.contentHtml,
      contentText: pendingArtifact.contentText,
      autoName: pendingArtifact.autoName,
      updatedAt: pendingArtifact.updatedAt,
    } : a);
    artifacts.value = updated;
    activeArtifactId.value = selectedId;
    saveArtifacts(getConversationId(), updated);
    close();
  }

  const selectedName = existing.find(a => a.id === selectedId)?.name ?? '';

  return (
    <div class="pa-dialog">
      <p class="pa-dialog-title">Pin this response?</p>

      <div class="pa-dialog-preview">{preview}</div>

      <div class="pa-dialog-section">
        <button
          class="pa-dialog-btn pa-dialog-btn--primary"
          onClick={pinAsNew}
          disabled={atCap}
          title={atCap ? 'Remove an artifact first to add a new one' : ''}
        >
          Pin as new{atCap ? ' (limit reached)' : ''}
        </button>
      </div>

      {existing.length > 0 && (
        <div class="pa-dialog-section">
          <p class="pa-dialog-label">Or replace an existing artifact:</p>
          <div class="pa-dialog-radio-list">
            {existing.map(a => (
              <label key={a.id} class="pa-dialog-radio-item">
                <input
                  type="radio"
                  name="pa-update-target"
                  value={a.id}
                  checked={selectedId === a.id}
                  onChange={() => setSelectedId(a.id)}
                />
                <span class="pa-dialog-radio-name">{a.name}</span>
              </label>
            ))}
          </div>
          <button
            class="pa-dialog-btn pa-dialog-btn--secondary"
            onClick={replaceExisting}
            disabled={!selectedId}
          >
            Replace "{selectedName}"
          </button>
        </div>
      )}

      <button class="pa-dialog-btn pa-dialog-btn--cancel" onClick={close}>
        Cancel
      </button>
    </div>
  );
}
