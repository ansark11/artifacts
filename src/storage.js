export async function getArtifacts(conversationId) {
  try {
    const result = await chrome.storage.session.get(conversationId);
    return result[conversationId] || [];
  } catch (err) {
    console.error('[PA] Storage read failed:', err);
    return [];
  }
}

export async function saveArtifacts(conversationId, artifacts) {
  try {
    await chrome.storage.session.set({ [conversationId]: artifacts });
  } catch (err) {
    console.error('[PA] Storage write failed:', err);
  }
}

// Remove all conversations except the current one to keep session storage tidy
export async function clearOtherConversations(currentConversationId) {
  try {
    const all = await chrome.storage.session.get(null);
    const toRemove = Object.keys(all).filter(k => k !== currentConversationId);
    if (toRemove.length > 0) {
      await chrome.storage.session.remove(toRemove);
    }
  } catch (err) {
    console.error('[PA] Storage cleanup failed:', err);
  }
}
