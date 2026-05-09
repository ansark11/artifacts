import { sanitizeHtml } from '../../utils/markdown.js'
import NameEditor from './NameEditor.jsx'

export default function Thumbnail({ artifact, isActive, onClick, onRename, onDelete }) {
  const sanitized = sanitizeHtml(artifact.contentHtml);

  function handleDelete(e) {
    e.stopPropagation();
    onDelete();
  }

  return (
    <div
      class={`pa-tab${isActive ? ' pa-tab--active' : ''}`}
      onClick={onClick}
      title={artifact.name}
    >
      <button
        class="pa-tab-delete"
        onClick={handleDelete}
        title="Remove artifact"
        aria-label="Remove artifact"
      >×</button>
      <div class="pa-tab-thumb-wrapper" aria-hidden="true">
        <div
          class="pa-tab-thumb-content"
          dangerouslySetInnerHTML={{ __html: sanitized }}
        />
      </div>
      <NameEditor name={artifact.name} onSave={onRename} />
    </div>
  );
}
