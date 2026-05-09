# Pinned Artifacts — Chrome Extension

A Chrome extension that lets users pin ChatGPT assistant responses as static, read-only artifacts in a collapsible side pane. Built and verified on chatgpt.com as of 2026-05-09.

---

## Status: ALL 8 PHASES COMPLETE ✓

---

## Tech Stack

| Layer | Choice | Why |
|---|---|---|
| Build | Vite 5 + `@crxjs/vite-plugin@2.0.0-beta.23` | Handles MV3 service worker + content script bundling |
| UI | Preact 10 + `@preact/signals` | Lightweight React-compatible with reactive signals |
| JSX transform | `esbuild: { jsx: 'automatic', jsxImportSource: 'preact' }` in vite.config.js | No import needed in every JSX file |
| Storage | `chrome.storage.session` | Auto-clears when browser closes; no manual TTL needed |
| HTML sanitization | DOMPurify | Prevents XSS from captured ChatGPT HTML |
| Syntax highlighting | `highlight.js/lib/common` | ~35 most-used languages, no CSS import needed |

---

## File Structure

```
src/
├── background.js               # Service worker — sets storage access level
├── content-script.js           # Main entry point — mounts app, pin button, hover tracking
├── storage.js                  # chrome.storage.session wrapper
├── site-adapter/
│   └── chatgpt.js              # ALL ChatGPT DOM logic (selectors, extraction, navigation)
├── side-pane/
│   ├── index.jsx               # Mounts Preact app into #pa-root
│   ├── state.js                # Preact signals (shared state)
│   ├── App.jsx                 # Root component
│   ├── components/
│   │   ├── TabStrip.jsx        # Horizontal row of thumbnail tabs
│   │   ├── Thumbnail.jsx       # Single tab with scaled preview + delete button
│   │   ├── NameEditor.jsx      # Double-click-to-rename inline editor
│   │   ├── ArtifactView.jsx    # Full content view with copy buttons + selection popup
│   │   └── UpdateDialog.jsx    # "Pin as new vs replace" dialog (shown when ≥1 artifact exists)
│   └── styles/
│       └── pane.css            # All UI styles, scoped under #pa-root
└── utils/
    ├── markdown.js             # sanitizeHtml() via DOMPurify
    └── highlight.js            # highlightAll(container) via hljs
```

---

## Key Architecture Decisions

### Shared state without message passing
The content script and the Preact app are in the **same bundle** (content-script.js imports from side-pane/). This means `state.js` signals (`artifacts`, `activeArtifactId`, etc.) are directly importable from both. No `chrome.runtime.sendMessage` is needed.

### Single floating pin button
Instead of injecting a button into every message element, there is one `position: fixed` button (`floatBtn`) in `document.body`. Its position is tracked via JS `mouseover` events. This avoids DOM injection into ChatGPT's message tree and makes it easy to show/hide with CSS classes.

### ChatGPT DOM adapter pattern
All ChatGPT-specific DOM knowledge is isolated in `src/site-adapter/chatgpt.js`. If ChatGPT changes their DOM, only this file needs updates. It exports pure functions with no side effects (except `onConversationChange` which sets up listeners).

### Code block HTML cleaning
ChatGPT renders code blocks as `<pre><div class="bg-black..."><div class="overflow-y-auto"><code class="!whitespace-pre hljs language-*">` — a complex structure with Tailwind classes. When pinning, `extractMessageContent` clones the live DOM, then rebuilds each `pre` as a clean `<pre><code class="language-*">` using `codeEl.innerText` from the **live** (not cloned) element. `innerText` must be read from a live element because detached nodes don't compute CSS-dependent whitespace/line breaks.

---

## State Shape (`src/side-pane/state.js`)

```js
artifacts        // signal([])  — array of artifact objects
activeArtifactId // signal(null) — id of the currently displayed artifact
isPaneOpen       // signal(true) — pane open/collapsed state
dialogState      // signal({ open: false, pendingArtifact: null })
paneWidth        // signal(380)  — current pane width in px (280–700)
```

### Artifact object shape
```js
{
  id: "art_<timestamp>_<random6>",
  name: "First 30 chars…",        // user-editable display name
  autoName: "First 30 chars…",    // original auto-generated name
  contentHtml: "<sanitized HTML>", // DOMPurify-sanitized captured HTML
  contentText: "plain text",       // for preview truncation and storage
  createdAt: 1234567890,
  updatedAt: 1234567890,
  sourceMessageId: "uuid or null"
}
```

---

## ChatGPT DOM Assumptions (`src/site-adapter/chatgpt.js`)

Verified against live chatgpt.com DOM on 2026-05-09. If ChatGPT changes their HTML structure, update this file.

| What | Selector / pattern |
|---|---|
| Assistant message container | `[data-message-author-role="assistant"]` |
| Rendered markdown content | `.markdown` (inside the message container) |
| Message ID | `data-message-id` attribute on the container |
| Conversation ID | `/c/<uuid>` in `location.pathname` |
| Stop button (streaming detection) | `button[data-testid="stop-streaming-button"]` or `button[aria-label*="Stop"]` |
| ChatGPT text input | `#prompt-textarea` (contenteditable div) |
| ChatGPT main layout element | `#main` (receives `padding-right` to make room for pane) |
| Dark mode | `document.documentElement.classList.contains('dark')` |

### Multi-block messages (thinking model)
ChatGPT's reasoning model splits one response into multiple sibling `[data-message-author-role="assistant"]` blocks separated by a "Thought for Xs" disclosure widget. `getMessageBlocks(el)` detects this by checking if the outermost ancestor has siblings matching the assistant selector, and returns all of them. `extractMessageContent` then combines their `.markdown` content.

---

## Feature Details by Phase

### Phase 1 — Scaffold
Project structure, `package.json`, `manifest.json`, `vite.config.js`, placeholder icons, `npm run build` passing.

### Phase 2 — Side Pane UI
- `position: fixed; right: 0; width: 380px` pane (now variable via `--pa-width` CSS custom property)
- When collapsed: pane is hidden, a blue vertical "Artifacts" tab button is shown at the right edge
- `#main` gets `padding-right: <paneWidth>px` so chat content isn't hidden behind the pane
- Dark mode: `MutationObserver` on `html.classList`, sets `data-pa-theme="dark|light"` on `#pa-root`

### Phase 3 — Floating Pin Button
- Single `position: fixed` button, not injected into messages
- Positioned at `rect.right + 8px` of the `.markdown` div
- 150ms grace-period timeout before hiding (prevents disappearing when mouse travels from message to button)
- `warnIfSelectorBroken(debug)` gated behind `DEBUG` flag in `content-script.js`

### Phase 4 — Storage & Persistence
- `chrome.storage.session` — auto-clears on browser close, no TTL needed
- **Critical**: `background.js` calls `chrome.storage.session.setAccessLevel({ accessLevel: 'TRUSTED_AND_UNTRUSTED_CONTEXTS' })` at module load. Without this, content scripts get `Access to storage is not allowed from this context`.
- `chrome.storage.onChanged` listener syncs state if another tab updates storage

### Phase 5 — Tab Strip with Thumbnails
- Horizontal scrollable strip of tabs at the top of the pane
- Each tab is 68px wide (scales with pane width), contains a CSS-scaled content preview and the artifact name
- Thumbnail scaling: content is rendered at 280px virtual width then scaled down via `transform: scale(thumbW/280)` using CSS custom properties
- Double-click on name to rename inline (`NameEditor` component)

### Phase 6 — Update Dialog
When the user clicks "Pin to Artifacts" and at least one artifact already exists, a dialog appears instead of silently appending:
- **"Pin as new"** — adds as a new artifact (disabled when at the 5-artifact cap)
- **"Replace [name]"** — radio-select an existing artifact to overwrite (content replaced, name kept)
- **"Cancel"** — discards the pending artifact
- If 0 artifacts exist, the dialog is skipped and the artifact is pinned directly

### Phase 7 — Interactions
**Copy code buttons**: After each render of `ArtifactView`, `useEffect` injects a "Copy" button into every `<pre>` element. The button is `position: absolute`, hidden until the `pre` is hovered. Clicking copies `code.textContent` to clipboard and shows "Copied!" for 2 seconds.

**Selection popup**: A `mouseup` listener on `.pa-artifact-view` detects text selection. If the selection is non-empty and anchored within the artifact, a dark floating popup appears above the selection with two buttons:
- **"Quote in chat"** — inserts `"selected text"\n\n` into ChatGPT's `#prompt-textarea` using `document.execCommand('insertText', false, text)` (which triggers React's synthetic events correctly)
- **"Ask about this"** — inserts a pre-framed question

The popup uses `position: fixed; transform: translate(-50%, calc(-100% - 8px))` so it floats above the selection regardless of scroll position. Clicking outside the popup closes it.

### Phase 8 — Polish
**Streaming detection**: `isStreamingActive()` checks for ChatGPT's stop button before showing the pin button. This prevents pinning a response that's still being generated.

**Delete artifact**: Each thumbnail tab has a small × button (top-right corner, visible on tab hover). Clicking it removes the artifact from state and storage and switches focus to the next artifact.

**Back-navigation fix**: `clearOtherConversations` is no longer called on conversation navigation — only on initial page load. Previously, every navigation cleared all other conversations' data, making back-navigation always show an empty pane.

**Resizable pane**: Drag handle on the left edge of the pane. Min 280px, max 700px, session-only (resets on reload). During drag, `#main` `padding-right` is updated without CSS transition (to avoid lag). Thumbnail dimensions scale proportionally via CSS custom properties (`--pa-width`, `--pa-tab-w`, `--pa-thumb-w`, `--pa-thumb-h`, `--pa-thumb-scale`) set on `#pa-root`.

---

## Known Limitations / Future Work

- **Pane width not persisted**: width resets to 380px on page reload (decision: session-only per user request)
- **Images in artifacts**: captured as `<img src="...">` pointing to ChatGPT's CDN — may break if ChatGPT rotates signed URLs
- **Streaming detection selectors**: if ChatGPT renames their stop button's `data-testid` or `aria-label`, streaming detection silently fails (pin button shows during generation)
- **Quote-in-chat `execCommand`**: `document.execCommand('insertText')` is deprecated but remains the most reliable way to insert text into React-controlled contenteditable inputs. Should be revisited if it breaks.
- **Max 5 artifacts**: hardcoded as `MAX_ARTIFACTS = 5` in `UpdateDialog.jsx`

---

## Build & Load

```bash
cd pinned-artifacts
npm install
npm run build   # outputs to dist/
```

Load in Chrome: `chrome://extensions` → Developer mode → Load unpacked → select `dist/`

After any code change, run `npm run build` and click the refresh icon on the extension card in `chrome://extensions`.
