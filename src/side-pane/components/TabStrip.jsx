import Thumbnail from './Thumbnail.jsx'

export default function TabStrip({ artifacts, activeId, onSelect, onRename, onDelete }) {
  return (
    <div class="pa-tab-strip" role="tablist">
      {artifacts.map(artifact => (
        <Thumbnail
          key={artifact.id}
          artifact={artifact}
          isActive={artifact.id === activeId}
          onClick={() => onSelect(artifact.id)}
          onRename={name => onRename(artifact.id, name)}
          onDelete={() => onDelete(artifact.id)}
        />
      ))}
    </div>
  );
}
