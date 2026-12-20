import type { NoteItem, UserPreferences } from '../types/note';
import { sanitizeTables } from '../utils/sanitize';

const NOTES_STORAGE_KEY = 'notaty_local_notes_v1';
const PREFS_STORAGE_KEY = 'notaty_local_prefs_v1';

export function loadLocalNotes(): NoteItem[] {
  try {
    const raw = localStorage.getItem(NOTES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return (parsed as NoteItem[]).map((note) => ({
      ...note,
      tables: Array.isArray(note.tables) ? sanitizeTables(note.tables) : [],
    }));
  } catch {
    return [];
  }
}

export function saveLocalNotes(notes: NoteItem[]): void {
  try {
    localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(notes));
  } catch {
    // Ignore storage quota errors silently in fallback mode
  }
}

export function clearLocalNotes(): void {
  try {
    localStorage.removeItem(NOTES_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function loadLocalPrefs(): Omit<UserPreferences, 'ownerId'> {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) {
      return {
        theme: 'light',
        viewMode: 'grid',
        defaultFont: 'cairo',
        defaultColor: 'paper',
      };
    }
    const parsed = JSON.parse(raw);
    return {
      theme: parsed.theme === 'dark' ? 'dark' : 'light',
      viewMode: parsed.viewMode === 'list' ? 'list' : 'grid',
      defaultFont: parsed.defaultFont ?? 'cairo',
      defaultColor: parsed.defaultColor ?? 'paper',
    };
  } catch {
    return {
      theme: 'light',
      viewMode: 'grid',
      defaultFont: 'cairo',
      defaultColor: 'paper',
    };
  }
}

export function saveLocalPrefs(prefs: Omit<UserPreferences, 'ownerId'>): void {
  try {
    localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // ignore
  }
}
