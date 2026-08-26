const DRAFT_KEY = 'jfdi:v1:draft';
const RECENTS_KEY = 'jfdi:v1:recents';

export function saveDraft(strip, title = 'Untitled nonsense') {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify({ strip, title, savedAt: Date.now() }));
  } catch (error) {
    console.warn('Could not save draft', error);
  }
}

export function loadDraft() {
  try {
    return JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null');
  } catch { return null; }
}

export function clearDraft() {
  localStorage.removeItem(DRAFT_KEY);
}

export function rememberRecent(strip, title = 'Untitled nonsense') {
  try {
    const current = JSON.parse(localStorage.getItem(RECENTS_KEY) || '[]');
    const next = [{ strip, title, savedAt: Date.now() }, ...current].slice(0, 6);
    localStorage.setItem(RECENTS_KEY, JSON.stringify(next));
  } catch (error) {
    console.warn('Could not save recent cartoon', error);
  }
}

export function loadRecents() {
  try { return JSON.parse(localStorage.getItem(RECENTS_KEY) || '[]'); }
  catch { return []; }
}