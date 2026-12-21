import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  type DocumentData,
} from 'firebase/firestore';
import {
  type FontFamilyId,
  type NoteColorId,
  type NoteItem,
  OperationType,
  type UserPreferences,
} from '../types/note';
import { normalizeNoteForWrite, sanitizeTables } from '../utils/sanitize';
import { db, handleFirestoreError } from './config';

function toMillis(value: unknown, fallback: number): number {
  if (value instanceof Timestamp) return value.toMillis();
  if (value && typeof value === 'object' && 'toMillis' in value && typeof (value as { toMillis: () => number }).toMillis === 'function') {
    return (value as { toMillis: () => number }).toMillis();
  }
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  return fallback;
}

function mapDocToNote(id: string, data: DocumentData): NoteItem {
  const now = Date.now();
  return {
    id,
    ownerId: String(data.ownerId ?? ''),
    title: String(data.title ?? ''),
    contentHtml: String(data.contentHtml ?? ''),
    plainText: String(data.plainText ?? ''),
    color: (data.color as NoteColorId) ?? 'paper',
    textColor: data.textColor ?? 'ink',
    fontFamily: (data.fontFamily as FontFamilyId) ?? 'cairo',
    fontSize: data.fontSize ?? 'base',
    textAlign: data.textAlign ?? 'right',
    paperStyle: data.paperStyle ?? 'ruled',
    coverStyle: data.coverStyle ?? 'sea',
    category: String(data.category ?? ''),
    isPinned: Boolean(data.isPinned),
    isArchived: Boolean(data.isArchived),
    hasTable: Boolean(data.hasTable),
    tables: Array.isArray(data.tables) ? sanitizeTables(data.tables) : [],
    checklists: Array.isArray(data.checklists) ? data.checklists : [],
    createdAtMs: toMillis(data.createdAt, now),
    updatedAtMs: toMillis(data.updatedAt, now),
  };
}

export async function fetchUserNotesRemote(uid: string): Promise<NoteItem[]> {
  const colPath = `users/${uid}/notes`;
  const q = query(
    collection(db, colPath),
    where('ownerId', '==', uid),
    limit(100)
  );
  try {
    const snapshot = await getDocs(q);
    return snapshot.docs
      .map((d) => mapDocToNote(d.id, d.data()))
      .sort((a, b) => {
        if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
        return b.updatedAtMs - a.updatedAtMs;
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colPath);
    throw error;
  }
}

export function subscribeUserNotes(
  uid: string,
  onNotes: (notes: NoteItem[]) => void,
  onError?: (err: Error) => void
) {
  const colPath = `users/${uid}/notes`;
  const q = query(
    collection(db, colPath),
    where('ownerId', '==', uid),
    limit(100)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const notes = snapshot.docs
        .map((d) => mapDocToNote(d.id, d.data()))
        .sort((a, b) => {
          if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
          return b.updatedAtMs - a.updatedAtMs;
        });
      onNotes(notes);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, colPath);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) {
          onError(wrapped);
        }
      }
    }
  );
}

export async function createNoteRemote(uid: string, note: NoteItem): Promise<void> {
  const docPath = `users/${uid}/notes/${note.id}`;
  const normalized = normalizeNoteForWrite(note, uid);
  try {
    await setDoc(doc(db, docPath), {
      ...normalized,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}

export async function updateNoteContentRemote(uid: string, note: NoteItem): Promise<void> {
  const docPath = `users/${uid}/notes/${note.id}`;
  const normalized = normalizeNoteForWrite(note, uid);
  try {
    // Matches Action: Edit note content, tables, checklists, and style in firestore.rules
    await updateDoc(doc(db, docPath), {
      title: normalized.title,
      contentHtml: normalized.contentHtml,
      plainText: normalized.plainText,
      color: normalized.color,
      textColor: normalized.textColor,
      fontFamily: normalized.fontFamily,
      fontSize: normalized.fontSize,
      textAlign: normalized.textAlign,
      paperStyle: normalized.paperStyle ?? 'ruled',
      coverStyle: normalized.coverStyle ?? 'sea',
      category: normalized.category,
      hasTable: normalized.hasTable,
      tables: normalized.tables,
      checklists: normalized.checklists,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function toggleNotePinRemote(
  uid: string,
  noteId: string,
  isPinned: boolean
): Promise<void> {
  const docPath = `users/${uid}/notes/${noteId}`;
  try {
    await updateDoc(doc(db, docPath), {
      isPinned: Boolean(isPinned),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function toggleNoteArchiveRemote(
  uid: string,
  noteId: string,
  isArchived: boolean
): Promise<void> {
  const docPath = `users/${uid}/notes/${noteId}`;
  try {
    await updateDoc(doc(db, docPath), {
      isArchived: Boolean(isArchived),
      isPinned: false,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function updateNoteColorRemote(
  uid: string,
  noteId: string,
  color: NoteColorId
): Promise<void> {
  const docPath = `users/${uid}/notes/${noteId}`;
  try {
    await updateDoc(doc(db, docPath), {
      color,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function deleteNoteRemote(uid: string, noteId: string): Promise<void> {
  const docPath = `users/${uid}/notes/${noteId}`;
  try {
    await deleteDoc(doc(db, docPath));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

export async function loadPreferencesRemote(uid: string): Promise<UserPreferences | null> {
  const docPath = `users/${uid}/preferences/settings`;
  try {
    const snap = await getDoc(doc(db, docPath));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      ownerId: String(data.ownerId ?? uid),
      theme: data.theme === 'dark' ? 'dark' : 'light',
      viewMode: data.viewMode === 'list' ? 'list' : 'grid',
      defaultFont: (data.defaultFont as FontFamilyId) ?? 'cairo',
      defaultColor: (data.defaultColor as NoteColorId) ?? 'paper',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, docPath);
  }
}

export async function savePreferencesRemote(
  uid: string,
  prefs: Omit<UserPreferences, 'ownerId'>
): Promise<void> {
  const docPath = `users/${uid}/preferences/settings`;
  try {
    await setDoc(doc(db, docPath), {
      ownerId: uid,
      theme: prefs.theme,
      viewMode: prefs.viewMode,
      defaultFont: prefs.defaultFont,
      defaultColor: prefs.defaultColor,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, docPath);
  }
}
