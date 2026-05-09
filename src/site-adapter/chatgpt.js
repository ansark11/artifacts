// Selectors verified against live chatgpt.com DOM on 2026-05-09
// If ChatGPT changes their DOM, only this file should need updates.

export const ASSISTANT_MESSAGE_SELECTOR = '[data-message-author-role="assistant"]';

// The rendered markdown content within an assistant message
const CONTENT_SELECTOR = '.markdown';

// ChatGPT nests certain block elements (tables, image blocks, canvas outputs) in their
// own [data-message-author-role="assistant"] containers inside the outer one.
// This walks up to the outermost matching ancestor so we always pin the full message.
export function getOutermostMessage(el) {
  let msg = el.closest?.(ASSISTANT_MESSAGE_SELECTOR);
  if (!msg) return null;
  while (true) {
    const ancestor = msg.parentElement?.closest?.(ASSISTANT_MESSAGE_SELECTOR);
    if (!ancestor) break;
    msg = ancestor;
  }
  return msg;
}

// ChatGPT's thinking model splits a single turn into multiple sibling
// [data-message-author-role="assistant"] blocks separated by the "Thought for Xs"
// disclosure widget. This returns ALL sibling blocks from the same turn so we can
// capture and pin the complete response.
export function getMessageBlocks(el) {
  const anchor = getOutermostMessage(el);
  if (!anchor) return null;

  const parent = anchor.parentElement;
  if (parent) {
    const siblings = [...parent.children].filter(
      child => child.matches(ASSISTANT_MESSAGE_SELECTOR)
    );
    if (siblings.length > 1) {
      return { blocks: siblings, anchor };
    }
  }

  return { blocks: [anchor], anchor };
}

// blocks: array of [data-message-author-role="assistant"] elements from the same turn.
// Combines their .markdown content so multi-block turns are captured completely.
export function extractMessageContent(blocks) {
  const htmlParts = [];
  const textParts = [];

  for (const block of blocks) {
    const contentEl = block.querySelector(CONTENT_SELECTOR);
    const source = contentEl || block;

    // Snapshot code block text from the live DOM before cloning.
    // innerText on a live element respects white-space:pre / CSS line breaks;
    // on a detached clone it falls back to textContent and loses indentation.
    const liveCodeInfo = [...source.querySelectorAll('pre')].map(pre => {
      const codeEl = pre.querySelector('code');
      if (!codeEl) return null;
      return {
        langClass: [...codeEl.classList].find(c => c.startsWith('language-')) ?? null,
        text: codeEl.innerText,
      };
    });

    // Clone to avoid mutating ChatGPT's live DOM, then rebuild each pre>code cleanly.
    const clone = source.cloneNode(true);
    clone.querySelectorAll('pre').forEach((pre, i) => {
      const info = liveCodeInfo[i];
      if (!info) return;
      const newCode = document.createElement('code');
      if (info.langClass) newCode.className = info.langClass;
      newCode.textContent = info.text;
      pre.innerHTML = '';
      pre.appendChild(newCode);
    });

    const html = clone.innerHTML.trim();
    const text = source.innerText.trim();
    if (html) { htmlParts.push(html); textParts.push(text); }
  }

  const messageId = blocks.map(b => b.getAttribute('data-message-id')).find(Boolean) || null;

  return {
    html: htmlParts.join('\n'),
    text: textParts.join('\n\n'),
    messageId,
  };
}

export function getConversationId() {
  // URL pattern: https://chatgpt.com/c/<uuid>
  const match = location.pathname.match(/\/c\/([a-f0-9-]+)/i);
  return match ? match[1] : 'new';
}

// Fires callback(newConversationId) whenever the conversation changes.
// Returns a cleanup function.
export function onConversationChange(callback) {
  let lastId = getConversationId();

  function check() {
    const current = getConversationId();
    if (current !== lastId) {
      lastId = current;
      callback(current);
    }
  }

  // popstate fires on back/forward, but ChatGPT also uses pushState for navigation
  window.addEventListener('popstate', check);
  // Poll as a fallback for pushState navigation that doesn't fire popstate
  const interval = setInterval(check, 1000);

  return function cleanup() {
    window.removeEventListener('popstate', check);
    clearInterval(interval);
  };
}

// Insert text at the end of ChatGPT's prompt input.
// Uses execCommand so React's synthetic event system picks up the change.
export function insertIntoChat(text) {
  const input = document.querySelector('#prompt-textarea');
  if (!input) return false;
  input.focus();
  const range = document.createRange();
  range.selectNodeContents(input);
  range.collapse(false);
  const sel = window.getSelection();
  sel.removeAllRanges();
  sel.addRange(range);
  document.execCommand('insertText', false, text);
  return true;
}

// Log a warning if the selector stops matching — only runs when debug=true
export function warnIfSelectorBroken(debug = false) {
  if (!debug) return;
  setTimeout(() => {
    const found = document.querySelectorAll(ASSISTANT_MESSAGE_SELECTOR).length;
    if (found === 0) {
      console.warn('[PA] No assistant messages found with selector:', ASSISTANT_MESSAGE_SELECTOR,
        '— ChatGPT may have changed their DOM.');
    }
  }, 5000);
}
