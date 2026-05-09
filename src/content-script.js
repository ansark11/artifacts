import { mount } from './side-pane/index.jsx'
import { artifacts, activeArtifactId, isPaneOpen, dialogState } from './side-pane/state.js'
import { getArtifacts, saveArtifacts, clearOtherConversations } from './storage.js'
import {
  extractMessageContent,
  getMessageBlocks,
  getConversationId,
  onConversationChange,
  warnIfSelectorBroken,
} from './site-adapter/chatgpt.js'

const DEBUG = false;

function log(...args) {
  if (DEBUG) console.log('[PA]', ...args);
}

// ── Artifact helpers ──────────────────────────────────────────────────────────

function makeArtifactId() {
  return `art_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function makeAutoName(text) {
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.length > 30 ? clean.slice(0, 30) + '…' : clean;
}

async function loadArtifacts(conversationId) {
  const stored = await getArtifacts(conversationId);
  artifacts.value = stored;
  activeArtifactId.value = stored.length > 0 ? stored[0].id : null;
}

async function pinMessage(blocks) {
  try {
    const { html, text, messageId } = extractMessageContent(blocks);
    const convId = getConversationId();
    const now = Date.now();
    const autoName = makeAutoName(text);

    const artifact = {
      id: makeArtifactId(),
      name: autoName,
      autoName,
      contentHtml: html,
      contentText: text,
      createdAt: now,
      updatedAt: now,
      sourceMessageId: messageId,
    };

    const current = artifacts.value;
    isPaneOpen.value = true;

    if (current.length === 0) {
      const updated = [artifact];
      artifacts.value = updated;
      activeArtifactId.value = artifact.id;
      await saveArtifacts(convId, updated);
    } else {
      dialogState.value = { open: true, pendingArtifact: artifact };
    }
    log('Artifact pinned:', artifact.id);
  } catch (err) {
    console.error('[PA] Failed to pin message:', err);
  }
}

// ── Floating pin button ───────────────────────────────────────────────────────

let activeBlocks = null; // all sibling blocks in the hovered turn
let floatBtn = null;
let hideTimeout = null;

function createFloatingButton() {
  const btn = document.createElement('button');
  btn.className = 'pa-pin-button';
  btn.textContent = 'Pin to Artifacts';
  btn.setAttribute('aria-label', 'Pin to Artifacts');
  document.body.appendChild(btn);

  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!activeBlocks) return;
    pinMessage(activeBlocks);
  });

  return btn;
}

function positionButton(anchor) {
  const el = anchor.querySelector('.markdown') || anchor;
  const rect = el.getBoundingClientRect();
  floatBtn.style.top = `${rect.top + 8}px`;
  floatBtn.style.left = `${rect.right + 8}px`;
}

function isStreamingActive() {
  // ChatGPT replaces the submit button with a stop button while generating
  return !!(
    document.querySelector('button[data-testid="stop-streaming-button"]') ||
    document.querySelector('button[aria-label*="Stop"]')
  );
}

function showButton(el) {
  if (isStreamingActive()) return;
  clearTimeout(hideTimeout);
  const result = getMessageBlocks(el);
  if (!result) return;
  activeBlocks = result.blocks;
  positionButton(result.anchor);
  floatBtn.classList.add('pa-pin-button--visible');
}

function scheduleHide() {
  clearTimeout(hideTimeout);
  hideTimeout = setTimeout(() => {
    activeBlocks = null;
    floatBtn.classList.remove('pa-pin-button--visible');
  }, 150);
}

function setupHoverTracking() {
  document.addEventListener('mouseover', (e) => {
    const result = getMessageBlocks(e.target);
    if (result) {
      showButton(result.anchor);
    } else if (floatBtn.contains(e.target)) {
      clearTimeout(hideTimeout);
    } else {
      scheduleHide();
    }
  });
}

// ── Init ──────────────────────────────────────────────────────────────────────

async function init() {
  try {
    if (document.getElementById('pa-root')) return;

    const root = document.createElement('div');
    root.id = 'pa-root';
    document.body.appendChild(root);
    mount(root);

    floatBtn = createFloatingButton();
    setupHoverTracking();
    warnIfSelectorBroken(DEBUG);

    const convId = getConversationId();
    await loadArtifacts(convId);
    await clearOtherConversations(convId);

    // Reload artifacts when conversation changes (don't clear — user may navigate back)
    onConversationChange(async (newConvId) => {
      await loadArtifacts(newConvId);
      log('Conversation changed to:', newConvId);
    });

    // Sync if storage is updated from another source (e.g., another tab)
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'session') return;
      const current = getConversationId();
      if (changes[current]) {
        artifacts.value = changes[current].newValue || [];
      }
    });

    log('Side pane mounted, conversation:', convId);
  } catch (err) {
    console.error('[PA] Failed to mount side pane:', err);
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
