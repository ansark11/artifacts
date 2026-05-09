import { useState, useEffect, useRef } from 'preact/hooks'
import { sanitizeHtml } from '../../utils/markdown.js'
import { highlightAll } from '../../utils/highlight.js'
import { insertIntoChat } from '../../site-adapter/chatgpt.js'

export default function ArtifactView({ artifact }) {
  const ref = useRef(null);
  const [popup, setPopup] = useState(null); // { x, y, text }

  // Highlight code and inject copy buttons after each render
  useEffect(() => {
    const container = ref.current;
    if (!container) return;
    highlightAll(container);

    container.querySelectorAll('pre').forEach(pre => {
      if (pre.querySelector('.pa-copy-code-btn')) return;
      const btn = document.createElement('button');
      btn.className = 'pa-copy-code-btn';
      btn.textContent = 'Copy';
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const code = pre.querySelector('code');
        navigator.clipboard.writeText(code?.textContent ?? '').then(() => {
          btn.textContent = 'Copied!';
          setTimeout(() => { btn.textContent = 'Copy'; }, 2000);
        });
      });
      pre.appendChild(btn);
    });
  }, [artifact?.id]);

  // Show selection popup when user highlights text in the artifact
  useEffect(() => {
    const container = ref.current;
    if (!container) return;

    function handleMouseUp() {
      setTimeout(() => {
        const sel = window.getSelection();
        const text = sel?.toString().trim();
        if (!text || !container.contains(sel.anchorNode)) {
          setPopup(null);
          return;
        }
        const rect = sel.getRangeAt(0).getBoundingClientRect();
        setPopup({ x: rect.left + rect.width / 2, y: rect.top, text });
      }, 10);
    }

    function handleMouseDown(e) {
      if (!e.target.closest('.pa-selection-popup')) setPopup(null);
    }

    container.addEventListener('mouseup', handleMouseUp);
    document.addEventListener('mousedown', handleMouseDown);
    return () => {
      container.removeEventListener('mouseup', handleMouseUp);
      document.removeEventListener('mousedown', handleMouseDown);
    };
  }, [artifact?.id]);

  if (!artifact) return null;

  const sanitized = sanitizeHtml(artifact.contentHtml);

  function quoteInChat() {
    insertIntoChat(`"${popup.text}"\n\n`);
    setPopup(null);
    window.getSelection()?.removeAllRanges();
  }

  function askAbout() {
    insertIntoChat(`Can you explain this in more detail: "${popup.text}"\n\n`);
    setPopup(null);
    window.getSelection()?.removeAllRanges();
  }

  return (
    <>
      <div
        class="pa-artifact-view"
        ref={ref}
        dangerouslySetInnerHTML={{ __html: sanitized }}
      />
      {popup && (
        <div
          class="pa-selection-popup"
          style={{ left: `${popup.x}px`, top: `${popup.y}px` }}
        >
          <button onClick={quoteInChat}>Quote in chat</button>
          <button onClick={askAbout}>Ask about this</button>
        </div>
      )}
    </>
  );
}
