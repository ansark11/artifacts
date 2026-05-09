import { useEffect } from 'preact/hooks'
import { effect } from '@preact/signals'
import { artifacts, activeArtifactId, isPaneOpen, dialogState, paneWidth } from './state.js'
import { saveArtifacts } from '../storage.js'
import { getConversationId } from '../site-adapter/chatgpt.js'
import TabStrip from './components/TabStrip.jsx'
import ArtifactView from './components/ArtifactView.jsx'
import UpdateDialog from './components/UpdateDialog.jsx'

const MIN_WIDTH = 280;
const MAX_WIDTH = 700;

export default function App() {
  // Sync #main padding-right whenever isPaneOpen or paneWidth changes
  useEffect(() => {
    return effect(() => {
      const main = document.querySelector('#main');
      if (!main) return;
      main.style.transition = 'padding-right 0.2s ease';
      main.style.paddingRight = isPaneOpen.value ? `${paneWidth.value}px` : '0px';
    });
  }, []);

  // Sync CSS vars on #pa-root whenever paneWidth changes
  useEffect(() => {
    return effect(() => {
      const root = document.getElementById('pa-root');
      if (!root) return;
      const w = paneWidth.value;
      root.style.setProperty('--pa-width', `${w}px`);
      const ratio = w / 380;
      root.style.setProperty('--pa-tab-w', `${Math.round(68 * ratio)}px`);
      const thumbW = Math.round(60 * ratio);
      const thumbH = Math.round(50 * ratio);
      root.style.setProperty('--pa-thumb-w', `${thumbW}px`);
      root.style.setProperty('--pa-thumb-h', `${thumbH}px`);
      root.style.setProperty('--pa-thumb-scale', (thumbW / 280).toFixed(4));
    });
  }, []);

  function startResize(e) {
    e.preventDefault();
    const startX = e.clientX;
    const startWidth = paneWidth.value;
    const main = document.querySelector('#main');
    if (main) main.style.transition = 'none';
    document.body.style.cursor = 'ew-resize';
    document.body.style.userSelect = 'none';

    function onMouseMove(ev) {
      const newWidth = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, startWidth + (startX - ev.clientX)));
      paneWidth.value = newWidth;
    }

    function onMouseUp() {
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);
      if (main) main.style.transition = 'padding-right 0.2s ease';
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    }

    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
  }

  // Watch html.classList for dark/light changes
  useEffect(() => {
    const root = document.getElementById('pa-root');
    if (!root) return;

    function syncTheme() {
      const isDark = document.documentElement.classList.contains('dark');
      root.setAttribute('data-pa-theme', isDark ? 'dark' : 'light');
    }
    syncTheme();

    const observer = new MutationObserver(syncTheme);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);

  function handleSelect(id) {
    activeArtifactId.value = id;
  }

  function handleRename(id, name) {
    const updated = artifacts.value.map(a =>
      a.id === id ? { ...a, name, updatedAt: Date.now() } : a
    );
    artifacts.value = updated;
    saveArtifacts(getConversationId(), updated);
  }

  function handleDelete(id) {
    const updated = artifacts.value.filter(a => a.id !== id);
    artifacts.value = updated;
    if (activeArtifactId.value === id) {
      activeArtifactId.value = updated.length > 0 ? updated[0].id : null;
    }
    saveArtifacts(getConversationId(), updated);
  }

  const activeArtifact = artifacts.value.find(a => a.id === activeArtifactId.value) ?? null;

  return (
    <>
      {!isPaneOpen.value && (
        <button
          class="pa-tab-button"
          onClick={() => { isPaneOpen.value = true; }}
          title="Open Artifacts"
          aria-label="Open Artifacts"
        >
          Artifacts
        </button>
      )}
      {isPaneOpen.value && (
        <div class="pa-pane">
          <div class="pa-drag-handle" onMouseDown={startResize} />
          <div class="pa-pane-header">
            <span class="pa-pane-title">Artifacts</span>
            <button
              class="pa-pane-toggle"
              onClick={() => { isPaneOpen.value = false; }}
              title="Collapse pane"
              aria-label="Collapse pane"
            >
              →
            </button>
          </div>

          {dialogState.value.open ? (
            <div class="pa-pane-body">
              <UpdateDialog />
            </div>
          ) : artifacts.value.length === 0 ? (
            <div class="pa-pane-body">
              <p class="pa-empty-state">
                Click "Pin to Artifacts" on any response to save it here.
              </p>
            </div>
          ) : (
            <>
              <TabStrip
                artifacts={artifacts.value}
                activeId={activeArtifactId.value}
                onSelect={handleSelect}
                onRename={handleRename}
                onDelete={handleDelete}
              />
              <div class="pa-pane-body">
                <ArtifactView artifact={activeArtifact} />
              </div>
            </>
          )}
        </div>
      )}
    </>
  );
}
